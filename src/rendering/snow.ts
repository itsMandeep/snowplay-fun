import {
  buildGeometryFromPath,
  GraphicsPath,
  Mesh,
  MeshGeometry,
  Shader,
  type Geometry,
} from 'pixi.js';
import type { SnowPalette } from '../config/stage';

// One material for all snow: flat light and flat shade, broken up by a fine paper grain. It is
// computed for each screen pixel, so it stays sharp at every size and density.
const vertex = `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vPosition;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  vPosition = aPosition;
  vUV = aUV;
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

const head = `#version 300 es
precision highp float;
in vec2 vPosition;
in vec2 vUV;
out vec4 finalColor;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec4 uShape;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Small blotches of shade. The amount says how much of the area they cover.
vec3 snow(vec2 p, float amount) {
  float speck = 0.7 * noise(p / 0.8) + 0.3 * noise(p / 2.4 + 40.0);
  return mix(uLit, uShade, 0.45 * amount + 0.55 * smoothstep(-0.2, 0.2, amount - speck));
}
`;

const driftFragment = `${head}
void main() {
  vec2 p = vPosition;
  float under = vUV.x;
  float slope = clamp(vUV.y, -1.2, 1.2);
  // Large tilted folds, darker on slopes that face right and away from the crest.
  float fold = noise(vec2(p.x * 0.75 + p.y * 1.25, p.y - p.x * 0.3) / uShape.x + uShape.y);
  float ragged = 0.1 * (noise(p / 7.0) - 0.5);
  float facet = smoothstep(0.43, 0.57, fold + ragged + 0.24 * slope + min(under, 90.0) / 700.0);
  float amount = 0.2 + 0.38 * facet + 0.1 * smoothstep(20.0, 110.0, under);
  amount *= smoothstep(-1.0, 7.0, under + 5.0 * slope);
  float alpha = uShape.z > 0.0 ? 1.0 - smoothstep(0.0, uShape.z, p.y) : 1.0;
  finalColor = vec4(snow(p, amount), 1.0) * alpha;
}`;

// uShape: radius, roll, outline seed, inner light of a wish snowman.
const ballFragment = `${head}
uniform vec4 uColor;
void main() {
  vec2 q = vUV;
  float s = uShape.z;
  float a = atan(q.y, q.x) - uShape.y;
  float edge = 0.945 + 0.027 * sin(2.0 * a + s) + 0.02 * sin(3.0 * a + 2.3 * s) + 0.009 * sin(5.0 * a + 4.1 * s);
  float d = length(q);
  float soft = fwidth(d);
  float alpha = 1.0 - smoothstep(edge - soft, edge + soft * 0.5, d);
  float c = cos(uShape.y), n = sin(uShape.y);
  vec2 grain = vec2(c * q.x + n * q.y, c * q.y - n * q.x) * uShape.x + s * 31.0;
  float shade = smoothstep(-0.05, 1.05, dot(q, vec2(0.5, 0.82)));
  vec3 color = snow(grain, shade * 0.66);
  if (uShape.w > 0.0) {
    // Warmth shines through the snow from below. Keep the grain fixed to the ball.
    float grainLight = noise(grain * 1.25);
    float warmth = smoothstep(-0.75, 0.6, q.y + 0.22 * (grainLight - 0.5));
    float core = 1.0 - smoothstep(0.1, 1.06, length(q - vec2(-0.18, 0.38)));
    vec3 amber = mix(vec3(1.0, 0.71, 0.4), vec3(1.0, 0.96, 0.79), core);
    color = mix(color, amber, uShape.w * warmth);
    // Cooler edges frame a soft center lit through uneven layers of snow.
    color -= vec3(0.13, 0.12, 0.09) * smoothstep(0.55, 1.02, d) * (1.0 - 0.6 * warmth);
    color += (0.035 + uShape.w * 0.085) * (grainLight - 0.5);
    color += uShape.w * core * vec3(0.12, 0.045, 0.01);
    alpha *= uColor.a;
  }
  finalColor = vec4(color, 1.0) * alpha;
}`;

// uShape: direction of the shade, how much of the shape is visible, and the reveal: 0 packs the
// shape together from grains, 1 and -1 wipe it in from the left or the right.
const solidFragment = `${head}
void main() {
  vec2 p = vPosition;
  float shade = smoothstep(-0.15, 1.0, dot(p, uShape.xy));
  if (uShape.w == 0.0) {
    if (noise(p / 5.0) * 0.98 > uShape.z) discard;
  } else if (0.5 + p.x * uShape.w > uShape.z) discard;
  finalColor = vec4(snow(p, shade * 0.62), 1.0);
}`;

type Four = [number, number, number, number];
const unit = (rgb: readonly number[]) => Float32Array.from(rgb, (v) => v / 255);

function material(fragment: string, palette: SnowPalette, shape: Four) {
  const values = new Float32Array(shape);
  const shader = Shader.from({
    gl: { vertex, fragment },
    resources: {
      snow: {
        uLit: { value: unit(palette.lit), type: 'vec3<f32>' },
        uShade: { value: unit(palette.shade), type: 'vec3<f32>' },
        uShape: { value: values, type: 'vec4<f32>' },
      },
    },
  });
  return {
    shader,
    set: (...next: Four) => {
      if (next.every((v, i) => Math.fround(v) === values[i])) return;
      values.set(next);
      (shader.resources as { snow: { update(): void } }).snow.update();
    },
  };
}

interface DriftOptions {
  palette: SnowPalette;
  count: number;
  /** Size of the folds, in pixels. */
  foldPx: number;
  seed: number;
  /** Fade the snow out over this distance below its foot. */
  fadePx?: number;
}

/** A band of snow between a top and a bottom line. */
export function createDriftMesh({ palette, count, foldPx, seed, fadePx = 0 }: DriftOptions) {
  const positions = new Float32Array(count * 6);
  const uvs = new Float32Array(count * 6);
  const indices = new Uint32Array((count - 1) * 12);
  for (let i = 0; i < count - 1; i++) {
    // Three points per column, so the shading follows the crest closely.
    const a = i * 3;
    indices.set(
      [a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4],
      i * 12,
    );
  }
  const geometry = new MeshGeometry({ positions, uvs, indices });
  const { shader } = material(driftFragment, palette, [foldPx, seed, fadePx, 0]);
  const mesh = new Mesh<Geometry, Shader>({ geometry, shader });
  return {
    mesh,
    /** `line(i)` gives x, the top and the bottom of column `i`. */
    update(line: (i: number) => readonly [x: number, top: number, bottom: number]) {
      for (let i = 0; i < count; i++) {
        const [x, top, bottom] = line(i);
        const [leftX, leftTop] = line(Math.max(0, i - 3));
        const [rightX, rightTop] = line(Math.min(count - 1, i + 3));
        const slope = (rightTop - leftTop) / Math.max(1, rightX - leftX);
        const middle = Math.min(bottom, top + 14);
        positions.set([x, top, x, middle, x, bottom], i * 6);
        uvs.set([0, slope, middle - top, slope, bottom - top, slope], i * 6);
      }
      geometry.getBuffer('aPosition').update();
      geometry.getBuffer('aUV').update();
    },
    destroy: () => {
      geometry.destroy();
      shader.destroy();
    },
  };
}

const quad = {
  positions: [-1, -1, 1, -1, 1, 1, -1, 1],
  uvs: [-1.05, -1.05, 1.05, -1.05, 1.05, 1.05, -1.05, 1.05],
  indices: [0, 1, 2, 0, 2, 3],
};

export type Snowballs = ReturnType<typeof createSnowballs>;
export type Snowball = ReturnType<Snowballs['make']>;

/** Round, slightly uneven balls. The light stays in place while a ball rolls. */
export function createSnowballs(palette: SnowPalette) {
  const geometry = new MeshGeometry({
    positions: new Float32Array(quad.positions),
    uvs: new Float32Array(quad.uvs),
    indices: new Uint32Array(quad.indices),
  });
  const shaders: Shader[] = [];
  return {
    make() {
      const { shader, set } = material(ballFragment, palette, [20, 0, 0, 0]);
      shaders.push(shader);
      const mesh = new Mesh<Geometry, Shader>({ geometry, shader });
      return {
        mesh,
        place(x: number, y: number, r: number, roll: number, seed: number, squash = 0, glow = 0) {
          mesh.visible = true;
          mesh.position.set(x, y + r * squash);
          mesh.scale.set(r * 1.05 * (1 + squash * 0.6), r * 1.05 * (1 - squash));
          set(r, roll, seed, glow);
        },
      };
    },
    destroy: () => {
      geometry.destroy();
      for (const shader of shaders) shader.destroy();
    },
  };
}

/** Any other snow shape, from an SVG path around its own origin. */
export function createSnowShape(
  palette: SnowPalette,
  path: string,
  light: readonly [number, number],
) {
  const geometry = buildGeometryFromPath({ path: new GraphicsPath(path, true) });
  const { shader, set } = material(solidFragment, palette, [light[0], light[1], 1, 0]);
  return {
    mesh: new Mesh<Geometry, Shader>({ geometry, shader }),
    reveal(share: number, wipe: 0 | 1 | -1, width = 1) {
      set(light[0], light[1], share, wipe / width);
    },
    destroy: () => {
      geometry.destroy();
      shader.destroy();
    },
  };
}
