import { Container, Graphics } from 'pixi.js';
import { igloo as iglooConfig } from '../config/play';
import { ride as config, tree as treeConfig } from '../config/rides';
import { colors, type SnowPalette } from '../config/stage';
import { seatOf, type Ride } from '../creations/ride';
import type { Playground } from '../physics/playground';
import { calmMood, type Figures } from './figure';
import { createRideArt, createTreeArt } from './rides';
import { createSnowShape, type Snowball, type Snowballs } from './snow';

// Both drawings stand on y = 0 with their middle at x = 0.
const domePath =
  'M-84 -1 C-86 -14 -85 -27 -80 -46 C-75 -65 -67 -76 -53 -87 C-42 -97 -27 -106 -6 -109 C14 -112 28 -106 40 -99 C53 -92 58 -84 65 -70 C72 -57 75 -45 78 -30 C81 -18 84 -9 84 -1 L75 2 L-77 2 Z';
const courses = [
  'M-52 -78 Q-2 -88 49 -78',
  'M-71 -53 Q0 -63 69 -52',
  'M-81 -28 Q-60 -32 -43 -31 M12 -32 Q48 -34 76 -28',
];
const joints = [
  'M-10 -103 Q-7 -92 -9 -84',
  'M-31 -80 Q-29 -68 -31 -60 M5 -83 Q7 -70 5 -60 M34 -79 Q37 -66 35 -57',
  'M-49 -54 Q-46 -42 -48 -33 M-13 -57 L-12 -51 M24 -57 Q27 -44 25 -35 M54 -52 Q57 -41 55 -32',
  'M-59 -27 Q-56 -15 -58 -5 M16 -31 Q19 -18 17 -4 M47 -30 Q50 -18 48 -6',
];
const doorPath = 'M-37 0 L-36.5 -20 C-34 -33 -27 -39 -14 -39 C-3 -39 2 -31 2 -19 L1.500 0 Z';
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const pop = (t: number) => {
  const u = clamp(t);
  return Math.max(0.001, u === 1 ? 1 : 1 + 2.6 * (u - 1) ** 3 + 1.6 * (u - 1) ** 2);
};
const lines = (paths: readonly string[], width: number, color: string) =>
  new Graphics().svg(
    `<svg><path d="${paths.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/></svg>`,
  );

function createIglooView(palette: SnowPalette) {
  const view = new Container();
  const dome = createSnowShape(palette, domePath, [0.0085, 0.0035]);
  const rows = lines(courses, 2.2, colors.joint);
  const bricks = lines(joints, 2.2, colors.joint);
  const door = new Graphics().svg(`<svg><path fill="${colors.door}" d="${doorPath}"/></svg>`);
  view.addChild(dome.mesh, rows, bricks, door);
  return {
    view,
    draw({ dome: igloo, time, calm }: Playground) {
      view.visible = igloo !== undefined;
      if (!igloo) return;
      const { age, shake } = igloo;
      view.position.set(igloo.x + (calm ? 0 : Math.sin(time * 70) * shake * 7), 0);
      dome.reveal(clamp(age / iglooConfig.formS) * 1.02, 0);
      const settle = calm ? 0 : Math.exp(-age * 7) * Math.sin(age * 22) * 0.05;
      view.scale.set(1 + settle, 1 - settle);
      rows.alpha = clamp((age - 0.45) * 3);
      bricks.alpha = clamp((age - 0.7) * 3);
      door.visible = igloo.door >= 0;
      door.scale.set(1, calm ? 1 : pop(igloo.door * 4));
    },
    destroy: dome.destroy,
  };
}

function createRideView(figures: Figures) {
  const view = new Container();
  const riders = figures.pool();
  const art = createRideArt();
  view.addChild(art.back, riders.view, art.front);

  function drawRiders(ride: Ride, { time, calm, beat }: Playground) {
    // Whee!
    const fast = Math.hypot(ride.vx, ride.vy) / 200;
    const cheer = clamp(ride.phase === 'board' || beat !== undefined ? 1 : fast);
    riders.begin();
    ride.riders.forEach(({ stack, r, body, from, age }, i) => {
      const seat = seatOf(ride, i);
      const t = calm ? 1 : clamp(age / config.jumpS);
      const joy = ride.phase === 'board' || beat !== undefined ? 3.5 : 1.3;
      const jolt = calm ? 0 : t * joy * Math.sin(time * (beat === undefined ? 9 : 12) + i * 1.7);
      const x = from.x + (seat.x - from.x) * t;
      const y = from.y + (seat.y - from.y) * t - Math.sin(Math.PI * t) * 46 + jolt;
      const roll = ride.angle * t + (calm ? 0 : 0.06 * Math.sin(time * 5 + i));
      const low = body + (Math.min(body, config.maxBodyR) - body) * t;
      riders.next().draw(
        [
          {
            x: x - Math.sin(roll) * -low,
            y: y + (r + low) * 0.78,
            r: low,
            roll,
            seed: stack.phase,
          },
          { x, y, r, roll, seed: stack.phase + 3 },
        ],
        {
          ...calmMood,
          look: ride.facing * (0.6 + 0.25 * Math.sin(time * 0.9 + i * 2)),
          phase: stack.phase,
          arms: ride.kind !== 'bus',
          raise: [cheer, cheer],
          scarf: stack.parts.length === 3,
          headphones: beat !== undefined,
          time,
          calm,
        },
      );
    });
    riders.end();
  }

  return {
    view,
    draw(game: Playground, blend: number) {
      const { time, calm, ride: now } = game;
      view.visible = now !== undefined;
      if (!now) return;
      const hum = calm || now.kind === 'sleigh' || now.phase !== 'drive' ? 0 : 1;
      const ride = {
        ...now,
        x: now.px + (now.x - now.px) * blend,
        y:
          now.py +
          (now.y - now.py) * blend +
          hum * Math.sin(time * 21) * 1.1 * Math.min(1, Math.abs(now.vx) / 90),
      };
      art.draw(ride, ride, time, calm);
      drawRiders(ride, game);
    },
  };
}

/** The igloo stands behind the snowmen and the car in front of them. */
export function createCreationViews(palette: SnowPalette, balls: Snowballs, figures: Figures) {
  const igloo = createIglooView(palette);
  const ride = createRideView(figures);
  const tree = createTreeArt();
  const old = new Container();
  const pool: Snowball[] = [];
  return {
    behind: old,
    igloo: igloo.view,
    tree: tree.view,
    ride: ride.view,
    draw(game: Playground, blend: number) {
      // The balls stay until the new shape has covered them.
      let used = 0;
      const { dome, ride: made, tree: plant, calm, time } = game;
      const keep = [
        ...(dome && dome.age < iglooConfig.formS ? dome.from : []),
        ...(made && made.age < config.formS ? made.from : []),
        ...(plant && plant.age < treeConfig.formS ? plant.from : []),
      ];
      for (const b of keep) {
        let ball = pool[used++];
        if (!ball) {
          ball = balls.make();
          pool.push(ball);
          old.addChild(ball.mesh);
        }
        let left = 1;
        if (made?.from.includes(b)) left -= made.age / config.formS;
        else if (plant?.from.includes(b)) left -= plant.age / treeConfig.formS;
        ball.place(b.x, b.y, b.r * Math.max(0.01, left), b.roll, b.seed);
      }
      for (; used < pool.length; used++) {
        const ball = pool[used];
        if (ball) ball.mesh.visible = false;
      }
      igloo.draw(game);
      ride.draw(game, blend);
      tree.view.visible = plant !== undefined;
      if (!plant) return;
      tree.view.position.set(
        plant.px + (plant.x - plant.px) * blend,
        plant.py + (plant.y - plant.py) * blend,
      );
      const sway = calm ? 0 : 0.012 * Math.sin(time * 1.3);
      tree.view.rotation = plant.lean + sway;
      const scale =
        treeConfig.scale * (plant.from.length && !calm ? clamp(plant.age / treeConfig.formS) : 1);
      tree.view.scale.set(scale * (1 + plant.squash * 0.7), scale * (1 - plant.squash));
      tree.draw(time, calm);
    },
    destroy: igloo.destroy,
  };
}
