import { Color, Container, Graphics, GraphicsContext } from 'pixi.js';
import { life } from '../config/play';
import { colors } from '../config/stage';
import type { Snowball, Snowballs } from './snow';

// Drawn 100 px large for a radius of 100, then scaled, so that curves stay smooth.
const unit = 100;
const dark = new Color(colors.arm).toRgb();
const lit = new Color(colors.armUp).toRgb();
const mix = (t: number) => ({
  r: 255 * (dark.r + (lit.r - dark.r) * t),
  g: 255 * (dark.g + (lit.g - dark.g) * t),
  b: 255 * (dark.b + (lit.b - dark.b) * t),
});
/** Length of the arm shape. */
const armLength = 60;
const shapes = () => ({
  eye: new GraphicsContext().circle(0, 0, unit).fill(colors.eye),
  // The nose is a cone seen from any side: a round base, and a wedge whose length shows the turn.
  base: new GraphicsContext().circle(0, 0, unit).fill(colors.accent),
  nose: new GraphicsContext().svg(
    `<svg><path fill="${colors.accent}" d="M0 -100 C35 -104 70 -62 97 -30 Q104 4 95 26 C66 52 32 98 0 100 Z"/></svg>`,
  ),
  arm: new GraphicsContext()
    .moveTo(-12, 8)
    .lineTo(30, -12)
    .moveTo(22, -8)
    .lineTo(26, -36)
    .moveTo(28, -11)
    .lineTo(52, -14)
    .moveTo(28, -11)
    .lineTo(45, -28)
    .stroke({ width: 9, color: '#ffffff', cap: 'round', join: 'round' }),
  band: new GraphicsContext().roundRect(-86, -25, 172, 50, 17).fill(0xffffff),
  headphones: new GraphicsContext().svg(
    `<svg><path d="M-98 -4 C-104 -142 104 -142 98 -4" fill="none" stroke="#6d5aa6" stroke-width="16"/><rect x="-120" y="-34" width="34" height="66" rx="16" fill="#8f7cc8"/><rect x="86" y="-34" width="34" height="66" rx="16" fill="#8f7cc8"/></svg>`,
  ),
  tail: new GraphicsContext().poly([0, 0, 58, 0, 80, 108, 28, 122]).fill(0xffffff),
});
type Shapes = ReturnType<typeof shapes>;

export interface Part {
  x: number;
  y: number;
  r: number;
  roll: number;
  seed: number;
  squash?: number;
  glow?: number;
}
export interface Mood {
  /** Where the face points, from -1 (left) to 1 (right). */
  look: number;
  /** From -1 (up) to 1 (down). */
  lookY: number;
  /** 0 to 1: eyes wide and arms up, because a ball hangs above. */
  wonder: number;
  /** 0 to 1 for the left and the right arm: held high. */
  raise: readonly [number, number];
  /** Seconds since it began to blow a kiss, or -1. */
  kiss: number;
  /** On while a song plays. */
  headphones: boolean;
  phase: number;
  scarf: boolean;
  scarfColors?: { band: number; tail: number };
  arms: boolean;
  /** Seconds since the face was made. */
  age: number;
  dizzy: boolean;
  time: number;
  calm: boolean;
}

/** What a snowman looks like when nothing is going on. */
export const calmMood: Mood = {
  look: 0,
  lookY: -0.05,
  wonder: 0,
  raise: [0, 0],
  kiss: -1,
  headphones: false,
  phase: 0,
  scarf: false,
  arms: false,
  age: 9,
  dizzy: false,
  time: 0,
  calm: false,
};

/** One snowman, or only its upper part when it sits in a car or a snowbank. */
function createFigure(balls: Snowballs, shape: Shapes) {
  const view = new Container();
  const part = (context: GraphicsContext) => new Graphics(context);
  const arms = [part(shape.arm), part(shape.arm)] as const;
  const [band, tail] = [part(shape.band), part(shape.tail)];
  const kissing = part(shape.arm);
  kissing.tint = colors.armUp;
  const headphones = part(shape.headphones);
  headphones.visible = false;
  const face = new Container();
  const eyes = [part(shape.eye), part(shape.eye)] as const;
  const [base, nose] = [part(shape.base), part(shape.nose)];
  face.addChild(...eyes, base, nose);
  const body = new Container();
  const snow: Snowball[] = [];
  view.addChild(...arms, body, tail, band, face, headphones, kissing);

  return {
    view,
    draw(parts: readonly Part[], mood: Mood) {
      const top = parts.at(-1);
      if (!top) return;
      view.visible = true;
      const { age, calm, time, look, lookY, wonder } = mood;
      const grow = (delay: number, pace = 6) => {
        const t = calm ? 1 : Math.max(0, Math.min(1, (age - delay) * pace));
        // A small overshoot makes each piece pop into place.
        return t === 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      };
      while (snow.length < parts.length) {
        const made = balls.make();
        snow.push(made);
        body.addChild(made.mesh);
      }
      snow.forEach((ball, i) => {
        const at = parts[i];
        if (at) ball.place(at.x, at.y, at.r, at.roll, at.seed, at.squash, at.glow);
        else ball.mesh.visible = false;
      });

      const chest = parts.at(-2);
      arms.forEach((arm, i) => {
        arm.visible = mood.arms && chest !== undefined;
        if (!chest) return;
        const side = i ? 1 : -1;
        const reach = (chest.r / unit) * Math.max(0.01, grow(0.16));
        const [c, s] = [Math.cos(chest.roll), Math.sin(chest.roll)];
        const wave = calm ? 0 : 0.05 * Math.sin(time * 2.1 + mood.phase + i);
        const up = mood.raise[i] ?? 0;
        // A raised arm starts at the shoulder.
        const [out, high] = [chest.r * (0.93 - 0.17 * up), chest.r * 0.5 * up];
        arm.position.set(chest.x + side * out * c + high * s, chest.y + side * out * s - high * c);
        const long = reach * (1 + 0.45 * up);
        arm.scale.set(long * side, long);
        arm.tint = up ? mix(Math.min(1, up * 1.4)) : colors.arm;
        arm.rotation = chest.roll + side * (wave - Math.max(0.45 * wonder, 0.75 * up));
      });

      // The hand goes to the mouth, then sends the kiss away.
      kissing.visible = mood.kiss >= 0 && chest !== undefined;
      if (kissing.visible && chest) {
        const side = look < 0 ? -1 : 1;
        const send = Math.max(0, Math.min(1, (mood.kiss - 0.6) * 4));
        const from = { x: chest.x + side * chest.r * 0.72, y: chest.y - chest.r * 0.5 };
        const mouth = { x: top.x + side * top.r * 0.45, y: top.y + top.r * 0.42 };
        const away = { x: from.x + side * chest.r * 0.95, y: from.y - chest.r * 0.75 };
        const x = mouth.x + (away.x - mouth.x) * send - from.x;
        const y = mouth.y + (away.y - mouth.y) * send - from.y;
        const t = Math.min(1, mood.kiss * 6);
        kissing.position.copyFrom(from);
        kissing.scale.set((Math.hypot(x, y) / armLength) * t, (chest.r / unit) * 1.2 * t);
        kissing.rotation = Math.atan2(y, x);
        const hidden = arms[side > 0 ? 1 : 0];
        hidden.visible = false;
      }

      const scale = top.r / unit;
      band.visible = tail.visible = mood.scarf;
      if (mood.scarf) {
        band.tint = mood.scarfColors?.band ?? colors.accent;
        tail.tint = mood.scarfColors?.tail ?? colors.accentDark;
        const [c, s] = [Math.cos(top.roll), Math.sin(top.roll)];
        const down = top.r * 0.93;
        band.position.set(top.x - s * down, top.y + c * down);
        band.rotation = top.roll;
        band.scale.set(scale * Math.max(0.01, grow(0.26)), scale);
        tail.position.set(band.x + c * top.r * 0.02, band.y + top.r * 0.18);
        tail.rotation = top.roll * 0.4 + (calm ? 0 : 0.07 * Math.sin(time * 2.4 + mood.phase));
        tail.scale.set(scale, scale * Math.max(0.01, grow(0.34)));
      }

      face.position.set(top.x, top.y);
      face.rotation = top.roll;
      face.scale.set(scale);
      headphones.visible = mood.headphones && !mood.dizzy;
      if (headphones.visible) {
        headphones.position.set(top.x, top.y);
        headphones.rotation = top.roll;
        headphones.scale.set(scale);
      }
      // Everybody blinks together.
      const closed =
        !calm && !mood.dizzy && time % life.blinkEveryS > life.blinkEveryS - life.blinkS;
      eyes.forEach((eye, i) => {
        const side = i ? 1 : -1;
        // The eye on the far side of a turned head sits closer to the middle.
        eye.position.set(look * 25 + side * (28 - 4 * Math.max(0, side * look)), -24 + lookY * 17);
        const wide = mood.dizzy ? (i ? 0.2 : 0.095) : 0.115;
        const size = wide * Math.max(0.01, grow(0.05 + i * 0.05)) * (1 + 0.4 * wonder);
        eye.scale.set(size * (closed ? 1.15 : 1), size * (closed ? 0.16 : 1));
        if (mood.dizzy && !calm) {
          eye.x += Math.cos(time * 9 + i * 2) * 3;
          eye.y += Math.sin(time * 9 + i * 2) * 3;
        }
      });
      const size = Math.max(0.01, grow(0.14));
      const thick = 0.115 * size;
      // Pointing at the viewer shows only the round base. Turning away shows the full cone.
      const length = Math.hypot(look, lookY * 0.8) * 0.66 * size;
      base.position.set(look * 18, 4 + lookY * 17);
      base.scale.set(thick * Math.max(0.35, 1 - length * 0.7), thick);
      nose.position.copyFrom(base.position);
      base.rotation = nose.rotation = Math.atan2(lookY * 0.8, look);
      nose.scale.set(Math.max(0.001, length), thick);
    },
  };
}

export type Figures = ReturnType<typeof createFigures>;

/** Reuses figures between frames. Call `begin`, then `next` for each one, then `end`. */
export function createFigures(balls: Snowballs) {
  const shape = shapes();
  return {
    pool() {
      const view = new Container();
      const figures: ReturnType<typeof createFigure>[] = [];
      let used = 0;
      return {
        view,
        begin() {
          used = 0;
        },
        next() {
          const figure = figures[used++];
          if (figure) return figure;
          const made = createFigure(balls, shape);
          figures.push(made);
          view.addChild(made.view);
          return made;
        },
        end() {
          for (let i = used; i < figures.length; i++) {
            const figure = figures[i];
            if (figure) figure.view.visible = false;
          }
        },
      };
    },
    destroy() {
      for (const context of Object.values(shape)) context.destroy();
    },
  };
}
