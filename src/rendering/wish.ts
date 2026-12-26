import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { wish } from '../config/wish';
import type { Playground } from '../physics/playground';
import { calmMood, type Figures } from './figure';

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => t * t * (3 - 2 * t);
type Guardian = (typeof wish.guardians)[number];

function makeCrystal() {
  const crystal = new Graphics();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    crystal.moveTo(0, 0).lineTo(50 * x, 50 * y);
    crystal
      .moveTo(38 * x + 13 * y, 38 * y - 13 * x)
      .lineTo(24 * x, 24 * y)
      .lineTo(38 * x - 13 * y, 38 * y + 13 * x);
  }
  return crystal.stroke({ width: 8, color: 0xfffff1, cap: 'round', join: 'round' });
}

/** A shallow patch of reflected warmth where each body meets the snow. */
function makeLight() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Cannot draw wish light');
  const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, '#fff7cc');
  glow.addColorStop(0.25, '#ffd37dc0');
  glow.addColorStop(0.55, '#ffaa4b46');
  glow.addColorStop(1, '#ff922600');
  c.fillStyle = glow;
  c.fillRect(0, 0, 128, 128);
  return Texture.from(canvas, true);
}

/** A gold circlet, drawn relative to the top of a head of radius 100. */
function makeCrown({ crown, tail }: Guardian) {
  const gold = 0xf4c76d;
  const light = 0xffe8ab;
  const piece = new Graphics();
  if (crown === 'royal') {
    piece.poly([-53, 13, -63, -49, -29, -26, 0, -73, 29, -26, 63, -49, 53, 13]).fill(gold);
    piece.circle(-63, -49, 8).circle(63, -49, 8).circle(0, -73, 10).fill(light);
    piece.roundRect(-55, 4, 110, 13, 6).fill(0xd19943);
    piece.poly([0, -37, 13, -18, 0, 1, -13, -18]).fill(tail);
  } else {
    piece
      .moveTo(-55, 19)
      .quadraticCurveTo(0, -5, 55, 19)
      .stroke({ width: 12, color: gold, cap: 'round' });
    if (crown === 'moon') {
      piece
        .moveTo(-32, -35)
        .bezierCurveTo(-22, -2, 22, -2, 32, -35)
        .bezierCurveTo(39, 19, -39, 19, -32, -35)
        .fill(light);
    } else {
      piece
        .poly([0, -59, 11, -29, 36, -20, 11, -10, 0, 17, -11, -10, -36, -20, -11, -29])
        .fill(light);
    }
  }
  return piece;
}

/** The bank hides the bases of the snowmen as they emerge and settle back into it. */
export function createWishView(figures: Figures, sparkle: Texture) {
  const view = new Container();
  const reflections = new Container();
  const light = makeLight();
  const snowmen = figures.pool();
  view.addChild(snowmen.view);
  const ornaments = wish.guardians.map((guardian) => ({
    guardian,
    pool: reflections.addChild(new Sprite({ texture: light, anchor: 0.5 })),
    crown: view.addChild(makeCrown(guardian)),
    glint: view.addChild(new Sprite({ texture: sparkle, anchor: 0.5 })),
    crystal: view.addChild(makeCrystal()),
    stars: Array.from({ length: 3 }, () =>
      view.addChild(new Sprite({ texture: sparkle, anchor: 0.5, visible: false })),
    ),
  }));

  return {
    view,
    reflections,
    destroy() {
      light.destroy(true);
    },
    draw(game: Playground) {
      const { wishAge: age, calm, time } = game;
      view.visible = reflections.visible = age !== undefined;
      if (age === undefined) return;
      const [left, right] = game.viewEdges();
      const spacing = Math.min(wish.spacingPx, (right - left) / 5.8);
      snowmen.begin();
      ornaments.forEach(({ guardian, pool, crown, glint, crystal, stars }, i) => {
        // The central figure arrives first and is the last to leave.
        const delay = calm ? 0 : Math.abs(i - 2) * wish.staggerS;
        const elapsed = age - delay;
        const riseAge = game.wishRiseAge - delay;
        const visible = Math.min(riseAge, wish.durationS - age - delay);
        const progress = clamp(visible / (calm ? wish.calmFadeS : wish.transitionS));
        const alpha = ease(calm ? progress : clamp(progress * 2));
        const x = (left + right) / 2 + (i - 2) * spacing;
        const r = Math.min(guardian.radiusPx, spacing * 0.33);
        const tall = guardian.crown === 'royal';
        const head = r * 0.67;
        const travel = calm ? 0 : (tall ? 3.8 : 2.8) * r * (1 - ease(progress));
        const ground = game.bankY(x);
        const body = ground - r * 0.77 + travel;
        const headY = body - r * (tall ? 2.56 : 1.51);
        const wave = calm
          ? 0
          : clamp((elapsed - wish.transitionS) * 4) *
            Math.sin(Math.PI * clamp((elapsed - wish.transitionS) / wish.waveS));
        const glow = 0.76 + 0.17 * wave;
        const shine = calm ? 0.65 : 0.5 + 0.5 * Math.cos(elapsed * 3.1 + i * 2.3);
        pool.position.set(x, ground + r * 0.06);
        pool.setSize(r * 2.7, r * 0.68);
        pool.alpha = alpha * glow * 0.48 * clamp(1 - travel / r);
        const tip = headY - head * (tall ? 1.7 : 1.34);
        glint.position.set(x, tip);
        glint.setSize(head * (0.18 + 0.32 * shine));
        glint.alpha = alpha * shine * 0.75;
        crystal.position.set(x - r * 0.42, body + r * 0.12);
        crystal.scale.set((r * 0.52) / 100);
        crystal.rotation = i * 0.45;
        crystal.alpha = alpha * (0.98 - 0.32 * shine);
        crown.visible = visible > 0;
        if (visible > 0) {
          const figure = snowmen.next();
          figure.draw(
            [
              { x, y: body, r, roll: 0, seed: i + 1, glow },
              ...(tall
                ? [{ x, y: body - r * 1.24, r: r * 0.79, roll: 0, seed: 8, glow: glow * 0.72 }]
                : []),
              { x, y: headY, r: head, roll: 0, seed: i + 6, glow: glow * 0.4 },
            ],
            {
              ...calmMood,
              arms: true,
              scarf: true,
              scarfColors: guardian,
              time: time + i * 0.39,
              calm,
              phase: i,
              age: riseAge,
              look: (2 - i) * 0.29,
              lookY: -wave * 0.65,
              raise: [wave * (1 + 0.2 * Math.sin(elapsed * 11)), wave * 1.1],
            },
          );
          figure.view.alpha = alpha;
          crown.alpha = alpha;
          crown.scale.set(head / 100);
          crown.position.set(x, headY - head);
        }
        stars.forEach((star, j) => {
          const t = (elapsed - wish.transitionS - wish.starDelayS * j) / wish.starS;
          star.visible = !calm && t > 0 && t < 1;
          if (!star.visible) return;
          star.position.set(
            x + (2 - i) * spacing * t * 0.45 + (j - 1) * r * 0.76 + Math.sin(t * 6 + i + j) * 7,
            headY - r * (1.15 + t * (3.4 + 0.6 * Math.sin(i + j * 2))),
          );
          star.scale.set((0.28 - j * 0.06) * Math.sin(Math.PI * t) ** 0.45);
          star.alpha = Math.sin(Math.PI * t);
        });
      });
      snowmen.end();
    },
  };
}
