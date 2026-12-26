import { expect, it } from 'vitest';
import { igloo, play } from '../../src/config/play';
import { ride } from '../../src/config/rides';
import { launch, velocity } from '../../src/interactions/throw';
import { createPlayground } from '../../src/physics/playground';

function scene(flat = true) {
  const g = createPlayground(3, () => 500);
  if (flat) for (const c of g.field.columns) c.depth = 4;
  function tick(seconds: number) {
    for (let i = 0; i < seconds * 60; i++) g.step(1 / 60, false);
  }
  /** Take a finished ball in the hand, high above the stage. */
  function take(r: number) {
    expect(g.press({ x: 318, y: -2 }, 5, 0)).toBe(true);
    if (!g.held) throw new Error('No ball');
    g.held.r = r;
    hold(318, -260);
  }
  /** Put the hand and its ball somewhere at once. */
  function hold(x: number, y: number) {
    g.move({ x, y }, 0);
    if (g.held) Object.assign(g.held, { x, y });
  }
  function drop(x: number, y: number, r = 20) {
    take(r);
    hold(x, y);
    g.release();
    tick(0.6);
  }
  function shoot(x: number, y: number, vx: number, vy = 0, r = 12) {
    take(r);
    hold(x, y);
    g.release(vx, vy);
  }
  return { g, tick, take, hold, drop, shoot };
}
function snowman(parts: number, x = 0) {
  const s = scene();
  s.drop(x, -40);
  s.drop(x, -72);
  if (parts === 3) s.drop(x, -106);
  expect(s.g.stacks[0]?.parts).toHaveLength(parts);
  return s;
}

it('clears a mound in one sweep, limits the ball and regrows slowly', () => {
  const { g, tick } = scene(false);
  expect(-g.field.surface(180)).toBeGreaterThan(75);
  g.press({ x: 300, y: -20 }, 5, 0);
  for (let x = 300; x >= 20; x -= 10) g.move({ x, y: -8 }, 0);
  expect(-g.field.surface(180)).toBeLessThan(12);
  // It swells smoothly instead of jumping to its size.
  expect(g.held?.r).toBeLessThan(12);
  tick(0.5);
  expect(g.held?.r).toBeGreaterThan(12);
  expect(g.held?.r).toBeLessThanOrEqual(play.sizes.bigger.radius);
  expect(g.bits.length).toBeGreaterThan(20);
  g.release();
  const low = -g.field.surface(180);
  tick(10);
  expect(-g.field.surface(180)).toBeGreaterThan(low + 3);
  expect(-g.field.surface(180)).toBeLessThan(low + 15);
});

it('makes a small, average or bigger ball from the snow it gathers, and never more', () => {
  const { small, average, bigger } = play.sizes;
  const sizeAfter = (length: number, rounds = 1) => {
    const { g, tick } = scene(false);
    g.press({ x: 300, y: -20 }, 5, 0);
    for (let i = 0; i < rounds; i++) {
      for (let x = 300; x >= 300 - length; x -= 5) g.move({ x, y: -8 }, 0);
      for (let x = 300 - length; i < rounds - 1 && x <= 300; x += 5) g.move({ x, y: -8 }, 0);
    }
    g.release();
    tick(2);
    return [...g.loose].sort((a, b) => b.r - a.r)[0]?.r;
  };
  expect(sizeAfter(30)).toBe(small.radius);
  expect(sizeAfter(200)).toBe(average.radius);
  expect(sizeAfter(560)).toBe(bigger.radius);
  expect(sizeAfter(560, 4)).toBe(bigger.radius);
});

it('gathers nothing without movement', () => {
  const { g } = scene(false);
  g.press({ x: 200, y: -30 }, 5, 0);
  for (let i = 0; i < 20; i++) g.move({ x: 200, y: -30 }, 0);
  expect(g.held?.r).toBeCloseTo(play.seedRadius);
});

it('limits a flick and drops after a pause', () => {
  const path = [
    { x: 0, y: 1, ms: 0 },
    { x: 90, y: 1, ms: 20 },
  ];
  expect(velocity(path, 20).vx).toBeCloseTo(play.maxSpeed);
  expect(velocity(path, 180).vx).toBe(0);
});

it('keeps a flick through a brief release delay and ignores a stationary tail', () => {
  const path = [
    { x: -50, y: 2, ms: 0 },
    { x: 0, y: 1, ms: 40 },
    { x: 1, y: 1, ms: 120 },
  ];
  const shot = launch(path, 129);
  expect(shot.vx).toBeGreaterThan(500);
  expect(shot.vy).toBeLessThan(-50);
  expect(launch(path, 270)).toEqual({ vx: 0, vy: 0 });
});

it('uses the final direction after a turn', () => {
  const path = [
    { x: 0, y: 0, ms: 0 },
    { x: 100, y: 0, ms: 100 },
    { x: 75, y: -10, ms: 130 },
    { x: 50, y: -20, ms: 160 },
  ];
  expect(launch(path, 170).vx).toBeLessThan(-500);
});

it('lifts one part out of a snowman and leaves the parts below', () => {
  const { g } = snowman(3);
  const middle = g.stacks[0]?.parts[1];
  if (!middle) throw new Error('Missing part');
  expect(g.press({ x: middle.x, y: middle.y }, 6, 0)).toBe(true);
  expect(g.held).toBe(middle);
  expect(g.stacks).toHaveLength(0);
  expect(g.loose).toHaveLength(2);
  g.reset();
  expect(g.held).toBeUndefined();
  expect(g.loose).toHaveLength(0);
});

it('takes only the head off with a hard hit up high', () => {
  const { g, tick, shoot } = snowman(3);
  shoot(-70, -88, 1000);
  tick(0.2);
  expect(g.stacks[0]?.parts).toHaveLength(2);
  expect(g.bits.length).toBeGreaterThan(10);
});

it('destroys the snowman with a hard hit at its foot', () => {
  const { g, tick, shoot } = snowman(2);
  shoot(-70, -24, 1000);
  tick(0.2);
  expect(g.stacks).toHaveLength(0);
  expect(g.loose).toHaveLength(0);
});

it('tips after a medium hit and stands up again', () => {
  const { g, tick, shoot } = snowman(2);
  shoot(-60, -58, 600);
  tick(0.2);
  expect(g.stacks[0]?.fall).toBeGreaterThan(0);
  tick(play.recoveryS + 0.2);
  expect(g.stacks[0]?.fall).toBe(0);
  expect(g.stacks[0]?.parts).toHaveLength(2);
});

it('stops a held ball at a snowman and lets it slide over when pushed on', () => {
  const { g, tick, take, hold } = snowman(2);
  take(16);
  hold(120, -20);
  g.move({ x: 20, y: -20 }, 0);
  let [closest, highest] = [Infinity, 0];
  for (let i = 0; i < 12; i++) {
    tick(1 / 60);
    closest = Math.min(closest, g.held?.x ?? 0);
  }
  // Beside the body, not inside it.
  expect(closest).toBeGreaterThan(18);
  g.move({ x: -120, y: -20 }, 0);
  for (let i = 0; i < 90; i++) {
    const before = { x: g.held?.x ?? 0, y: g.held?.y ?? 0 };
    tick(1 / 60);
    const held = g.held;
    if (!held) throw new Error('Dropped');
    highest = Math.min(highest, held.y);
    expect(Math.hypot(held.x - before.x, held.y - before.y)).toBeLessThan(70);
    for (const part of g.stacks[0]?.parts ?? [])
      expect(Math.hypot(held.x - part.x, held.y - part.y)).toBeGreaterThan(
        (held.r + part.r) * 0.85,
      );
  }
  expect(highest).toBeLessThan(-75);
  expect(g.held?.x).toBeCloseTo(-120, 0);
  expect(g.stacks[0]?.parts).toHaveLength(2);
});

it('melts snow under an open hand and rolls it into a ball', () => {
  const { g, tick } = scene(false);
  g.move({ x: 320, y: -150 }, 0);
  expect(g.bits).toHaveLength(0);
  for (let x = 320; x >= 60; x -= 4) {
    g.move({ x, y: -12 }, 0);
    tick(1 / 60);
  }
  expect(-g.field.surface(200)).toBeLessThan(25);
  expect(g.held).toBeUndefined();
  expect(g.loose).toHaveLength(1);
  expect(g.loose[0]?.r).toBeGreaterThan(play.rollRadius);
  tick(2);
  expect(g.loose[0]?.rest).toBe(true);
});

it('leaves the snow and its ball alone when the hand moves below them', () => {
  const { g, tick } = scene(false);
  const depths = () => g.field.columns.map((c) => c.depth);
  const before = depths();
  for (let x = 320; x >= -320; x -= 4) g.move({ x, y: 14 }, 0);
  expect(depths()).toEqual(before);
  for (let x = 320; x >= 200; x -= 4) {
    g.move({ x, y: -12 }, 0);
    tick(1 / 60);
  }
  const rolled = g.loose[0];
  if (!rolled) throw new Error('No ball');
  tick(0.1);
  const at = rolled.x;
  for (let x = 200; x >= 0; x -= 4) {
    g.move({ x, y: 60 }, 0);
    tick(1 / 60);
  }
  expect(g.loose).toHaveLength(1);
  expect(Math.abs(rolled.x - at)).toBeLessThan(25);
});

it('turns its face evenly and looks up at a ball held above', () => {
  const { g, tick, take, hold } = snowman(2);
  g.move({ x: -250, y: -200 }, 0);
  tick(1);
  const s = g.stacks[0];
  if (!s) throw new Error('No snowman');
  expect(s.look).toBeLessThan(-0.6);
  g.move({ x: 250, y: -200 }, 0);
  let largest = 0;
  for (let i = 0; i < 40; i++) {
    const before = s.look;
    tick(1 / 60);
    largest = Math.max(largest, s.look - before);
  }
  expect(s.look).toBeGreaterThan(0.6);
  expect(largest).toBeLessThan(0.15);
  take(14);
  hold(0, -120);
  tick(0.6);
  expect(s.lookY).toBeLessThan(-0.4);
  expect(s.wonder).toBeGreaterThan(0.8);
});

it('watches a flying ball', () => {
  const { g, tick, shoot } = snowman(2, 0);
  g.move({ x: 200, y: -200 }, 0);
  tick(0.6);
  expect(g.stacks[0]?.look).toBeGreaterThan(0.5);
  shoot(-150, -200, -200, -700);
  tick(0.6);
  expect(g.stacks[0]?.look).toBeLessThan(-0.5);
});

it('bursts on a hard landing and in the lower bank', () => {
  const { g, tick, shoot } = scene();
  shoot(0, -200, 100, 1000);
  tick(0.3);
  expect(g.loose).toHaveLength(0);
  expect(g.bits.length).toBeGreaterThan(0);
  shoot(300, -60, 500);
  tick(1.9);
  expect(g.loose).toHaveLength(0);
});

function row(count: number, from = -100) {
  const s = scene();
  for (let i = 0; i < count; i++) s.drop(from + i * 40, -30);
  return s;
}
it('keeps a row of balls still', () => {
  const { g, tick } = row(5);
  expect(g.loose).toHaveLength(5);
  const before = g.loose.map((b) => b.x);
  before.forEach((x, i) => {
    expect(Math.abs(x - (-100 + i * 40))).toBeLessThan(6);
  });
  tick(3);
  g.loose.forEach((b, i) => {
    expect(Math.abs(b.x - (before[i] ?? 0))).toBeLessThan(1);
  });
});

function pile() {
  const s = row(5);
  for (let i = 0; i < 4; i++) {
    const [a, b] = [s.g.loose[i], s.g.loose[i + 1]];
    s.drop(((a?.x ?? 0) + (b?.x ?? 0)) / 2 + 2, -75);
    if (i < 3) expect(s.g.loose.filter((q) => q.nest)).toHaveLength(i + 1);
  }
  s.tick(1);
  return s;
}
it('turns a pile into an igloo whose door opens under the hand', () => {
  const { g, tick } = pile();
  expect(g.dome).toBeDefined();
  expect(g.loose).toHaveLength(0);
  expect(g.stacks).toHaveLength(0);
  expect(g.dome?.door).toBe(-1);
  g.move({ x: g.dome?.x ?? 0, y: -30 }, 0);
  expect(g.dome?.door).toBe(0);
  tick(0.5);
  expect(g.dome?.door).toBeGreaterThan(0.4);
});
it('breaks the igloo after enough hard hits', () => {
  const { g, tick, shoot } = pile();
  for (let i = 0; i < igloo.hits; i++) {
    expect(g.dome).toBeDefined();
    shoot(-240, -50, 1000);
    tick(0.4);
  }
  expect(g.dome).toBeUndefined();
});
it('never makes a car from a row that nobody wiped', () => {
  const { g, tick } = row(3);
  tick(ride.touchWaitS * 2);
  g.move({ x: -110, y: -120 }, 0);
  g.move({ x: 60, y: -120 }, 0);
  expect(g.ride).toBeUndefined();
  expect(g.loose).toHaveLength(3);
});
it('faces the way the hand was waved, and drives forwards and in reverse', () => {
  for (const way of [1, -1]) {
    const { g, tick } = row(3);
    g.move({ x: way > 0 ? -130 : 20, y: -120 }, 0);
    g.move({ x: way > 0 ? -130 : 20, y: -22 }, 0);
    g.move({ x: way > 0 ? 20 : -130, y: -22 }, 0);
    // One stroke may be a hand on its way to more snow.
    expect(g.ride).toBeUndefined();
    g.move({ x: way > 0 ? -130 : 20, y: -22 }, 0);
    expect(g.ride?.kind).toBe('car');
    expect(g.ride?.direction).toBe(-way);
    tick(3);
    g.drive(0, -1);
    tick(0.3);
    expect((g.ride?.vx ?? 0) * way).toBeLessThan(0);
    g.drive(0, 1);
    tick(0.4);
    expect((g.ride?.vx ?? 0) * way).toBeGreaterThan(0);
    expect(g.ride?.direction).toBe(-way);
  }
});
it('wipes a row into a car that picks up the snowmen, follows the player and lands in the bank', () => {
  const { g, tick, drop } = row(3);
  drop(160, -40);
  drop(160, -72);
  expect(g.stacks).toHaveLength(1);
  g.move({ x: 20, y: -120 }, 0);
  g.move({ x: 20, y: -22 }, 0);
  g.move({ x: -130, y: -22 }, 0);
  g.move({ x: 20, y: -22 }, 0);
  expect(g.ride?.phase).toBe('board');
  expect(g.loose).toHaveLength(0);
  tick(3);
  expect(g.stacks).toHaveLength(0);
  // Only the snowman the player built gets in.
  expect(g.ride?.riders).toHaveLength(1);
  // It waits for the player.
  tick(4);
  expect(g.ride?.phase).toBe('drive');
  expect(g.ride?.vx).toBe(0);
  const start = g.ride?.x ?? 0;
  g.drive(1);
  tick(0.5);
  expect(g.ride?.x).toBeGreaterThan(start + 20);
  g.drive(-1);
  tick(1);
  expect(g.ride?.vx).toBeLessThan(0);
  // It reverses without turning round.
  expect(g.ride?.direction).toBe(1);
  g.drive(0);
  tick(3);
  expect(g.ride?.vx).toBe(0);
  g.drive(1);
  tick(5);
  expect(g.ride).toBeUndefined();
  expect(g.buried).toHaveLength(1);
  tick(ride.buriedS + 2);
  expect(g.buried).toHaveLength(0);
});

it('scoops a ball from the lower snowbank', () => {
  const { g, tick } = scene();
  expect(g.press({ x: 0, y: 510 }, 5, 0)).toBe(true);
  for (let i = 0; i < 40; i++) g.gather({ x: i * 5, y: 510 }, 400, 5, 0);
  expect(g.bits.length).toBeGreaterThan(10);
  tick(0.5);
  expect(g.held?.r).toBeGreaterThan(12);
  g.release();
  expect(g.digsBank).toBe(true);
});

const steps = (g: ReturnType<typeof scene>['g'], seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60, false);
};

it('fills up, stops, and asks for sweeping until some snow is gone', () => {
  const g = createPlayground(3, () => 500);
  steps(g, 5);
  expect(g.field.full).toBe(false);
  expect(g.helper).toBeUndefined();
  steps(g, 90);
  expect(g.field.full).toBe(true);
  expect(g.helper?.up).toBe(1);
  const depth = -g.field.surface(180);
  steps(g, 30);
  expect(-g.field.surface(180)).toBeCloseTo(depth, 0);
  for (let x = 320; x > 60; x -= 5) g.field.carve(x, -8);
  steps(g, 0.3);
  expect(g.field.full).toBe(false);
  expect(g.helper?.joy).toBeGreaterThan(0);
  steps(g, 3);
  expect(g.helper).toBeUndefined();
});

it.each(['car', 'bus', 'sleigh'] as const)('brings a %s without making snowmen', (kind) => {
  const { g } = scene();
  g.summon(kind);
  for (let i = 0; i < 6 * 60; i++) {
    g.step(1 / 60, false);
    expect(g.stacks).toHaveLength(0);
  }
  expect(g.ride?.phase).toBe('drive');
  expect(g.ride?.riders).toHaveLength(0);
  g.summon(kind);
  expect(g.ride).toBeUndefined();
  expect(g.stacks).toHaveLength(0);
});

it('fills a bus with the snowmen around, and gives them back', () => {
  const s = scene();
  for (const x of [-200, 200]) {
    s.drop(x, -40);
    s.drop(x, -72);
  }
  const { g } = s;
  g.summon('bus');
  expect(g.ride?.phase).toBe('arrive');
  steps(g, 1.4);
  expect(g.stacks.length + (g.ride?.riders.length ?? 0)).toBe(2);
  expect(g.stacks.some((s) => s.cheer > 0.5)).toBe(true);
  steps(g, 8);
  expect(g.ride?.phase).toBe('drive');
  expect(g.ride?.riders).toHaveLength(2);
  expect(g.stacks).toHaveLength(0);
  g.drive(1, 0);
  steps(g, 0.9);
  g.drive(0, 0);
  // Asking again sends it away and gives the snowmen back.
  g.summon('bus');
  expect(g.ride).toBeUndefined();
  expect(g.stacks).toHaveLength(2);
  for (const s of g.stacks) expect(Math.abs(s.parts[0]?.x ?? 999)).toBeLessThan(play.half);
});

it('leaves snowmen without a seat on the stage', () => {
  const s = scene();
  for (const x of [-280, -200, 200, 280]) {
    s.drop(x, -40);
    s.drop(x, -72);
  }
  expect(s.g.stacks).toHaveLength(4);
  s.g.summon('car');
  steps(s.g, 8);
  expect(s.g.ride?.riders).toHaveLength(3);
  expect(s.g.stacks).toHaveLength(1);
});

it('flies a reindeer after a kiss, inside the view', () => {
  const { g } = snowman(2, -150);
  g.summon('sleigh');
  let hearts = false;
  for (let i = 0; i < 9 * 60; i++) {
    g.step(1 / 60, false);
    if (g.charms.some((c) => c.kind === 'heart')) {
      hearts = true;
      // The kiss comes before the ride.
      expect(g.ride?.riders).toHaveLength(0);
    }
    if (g.ride?.phase === 'drive') break;
  }
  expect(hearts).toBe(true);
  expect(g.ride?.riders).toHaveLength(1);
  g.drive(0, -1);
  steps(g, 0.9);
  expect(g.ride?.y).toBeLessThan(-120);
  g.drive(0, 0);
  steps(g, 1);
  const height = g.ride?.y ?? 0;
  steps(g, 2);
  expect(Math.abs((g.ride?.y ?? 0) - height)).toBeLessThan(25);
  expect(g.ride?.phase).toBe('drive');
});

it.each([
  ['left', -1, 0],
  ['right', 1, 0],
  ['the top', 0, -1],
  ['the snowbank', 1, 1],
] as const)('crashes the reindeer after it leaves by %s', (_, x, y) => {
  const { g } = snowman(2, -150);
  g.summon('sleigh');
  for (let i = 0; i < 9 * 60 && g.ride?.phase !== 'drive'; i++) g.step(1 / 60, false);
  g.drive(0, -1);
  steps(g, 0.4);
  g.drive(x, y);
  steps(g, 9);
  expect(g.ride).toBeUndefined();
  expect(g.buried).toHaveLength(1);
  // The rider comes up inside the window.
  expect(Math.abs(g.buried[0]?.x ?? 999)).toBeLessThan(700);
});

it('plants a tree that can be carried, and gathers the snowmen around it', () => {
  const s = scene();
  for (const x of [-250, 180]) {
    s.drop(x, -40);
    s.drop(x, -72);
  }
  const { g } = s;
  g.plant();
  steps(g, 2);
  const tree = g.tree;
  if (!tree) throw new Error('No tree');
  expect(tree.rest).toBe(true);
  expect(g.press({ x: tree.x, y: tree.y - 60 }, 5, 0)).toBe(true);
  g.move({ x: 100, y: -140 }, 0);
  steps(g, 0.6);
  expect(tree.x).toBeCloseTo(100, 0);
  g.release();
  steps(g, 1);
  expect(tree.rest).toBe(true);
  const far = () => g.stacks.map((q) => Math.abs((q.parts[0]?.x ?? 0) - tree.x));
  const before = Math.max(...far());
  steps(g, 1);
  // Slowly.
  expect(before - Math.max(...far())).toBeLessThan(45);
  steps(g, 12);
  expect(Math.max(...far())).toBeLessThan(130);
  g.plant();
  expect(g.tree).toBeUndefined();
});

it('dances to a song and stops with it', () => {
  const { g } = snowman(2);
  g.dance(120);
  let hop = 0;
  for (let i = 0; i < 300; i++) {
    g.step(1 / 60, false);
    hop = Math.max(hop, g.stacks[0]?.hop ?? 0);
  }
  expect(hop).toBeGreaterThan(4);
  expect(g.charms.some((c) => c.kind === 'note')).toBe(true);
  g.dance(0);
  steps(g, 1);
  expect(g.stacks[0]?.hop).toBe(0);
});

it('waves six balls into a bus, also while a car is there', () => {
  const { g, tick } = row(6);
  g.summon('car');
  tick(3);
  expect(g.ride?.phase).toBe('drive');
  expect(g.loose).toHaveLength(6);
  g.move({ x: -130, y: -120 }, 0);
  for (const x of [-130, 130, -130]) g.move({ x, y: -22 }, 0);
  expect(g.ride?.kind).toBe('bus');
  expect(g.loose).toHaveLength(0);
  tick(2);
  expect(g.ride?.phase).toBe('drive');
});

it.each([0, 6, -6, 9, -9])('grows a tree from 3, 2 and 1 balls let go %d px off', (off) => {
  const s = row(3);
  const { g } = s;
  s.drop(-80 + off, -70, 18);
  s.drop(-40 - off, -70, 21);
  expect(g.loose.filter((b) => b.nest)).toHaveLength(2);
  s.drop(-60 + off, -105, 17);
  s.tick(1);
  expect(g.stacks).toHaveLength(0);
  expect(g.loose).toHaveLength(0);
  expect(g.tree?.rest).toBe(true);
  expect(Math.abs((g.tree?.x ?? 999) + 60)).toBeLessThan(10);
});

it('floats a thrown ball, and lets go of the float once it lands', () => {
  const { g, tick, shoot } = scene();
  shoot(-200, -40, 300, -250, 18);
  const [b] = g.loose;
  tick(0.6);
  expect(b?.thrown).toBeGreaterThan(0.5);
  expect(b?.grounded).toBe(false);
  tick(1.2);
  expect(b?.thrown).toBeUndefined();
  expect(b?.grounded).toBe(true);
  expect(Math.abs(b?.x ?? 999)).toBeLessThan(play.half);
  // Even a very hard flick from one end comes down on the stage or just past it.
  const s = scene();
  const flick = launch(
    [0, 16, 32, 48, 64].map((ms) => ({ x: ms * 1.5, y: 0, ms })),
    64,
  );
  s.shoot(-250, -60, flick.vx, flick.vy, 18);
  const [hard] = s.g.loose;
  while (hard && hard.y < 0 && !hard.grounded) s.g.step(1 / 60, false);
  expect(hard?.x).toBeLessThan(play.half * 1.5);
});

it('swells a tiny ball to the small size once let go, and leaves a big one', () => {
  const s = scene();
  for (const [x, r] of [
    [-100, 10],
    [100, 24],
  ] as const) {
    s.take(r);
    s.hold(x, -30);
    s.g.release();
  }
  const [small, big] = s.g.loose;
  expect(small?.r).toBeLessThan(play.sizes.small.radius);
  s.tick(1.5);
  expect(small?.r).toBe(play.sizes.small.radius);
  // The hand gathers a last trace of snow as it lifts off.
  expect(big?.r).toBeCloseTo(24, 0);
});

it('waves a loose row of small balls into a car, also when one is nudged on the way', () => {
  const s = scene();
  for (const x of [-100, -56, -10]) s.drop(x, -30, 9);
  const { g } = s;
  g.move({ x: -150, y: -120 }, 0);
  for (const [i, x] of [-140, -80, -8, -60, -104].entries()) {
    const nudged = g.loose[1];
    if (i === 1 && nudged) nudged.vx = 30;
    g.move({ x, y: -22 }, 0);
    s.tick(0.1);
  }
  expect(g.ride?.kind).toBe('car');
});

it('never bursts a ball that the hand rolls over the hills, into a snowman or to the edge', () => {
  for (const speed of [3, 6, 9]) {
    const { g } = scene(false);
    for (let x = 320; x >= -340; x -= speed) {
      g.move({ x, y: Math.min(-3, g.field.surface(x) + 6) }, 0);
      g.step(1 / 60, false);
    }
    for (let i = 0; i < 120; i++) g.step(1 / 60, false);
    expect(g.loose.length).toBeGreaterThan(0);
  }
  const { g } = snowman(2, 0);
  for (const c of g.field.columns) if (c.x > 60) c.depth = 40;
  for (let x = 300; x >= -100; x -= 6) {
    g.move({ x, y: x > 60 ? -36 : -8 }, 0);
    g.step(1 / 60, false);
  }
  for (let i = 0; i < 60; i++) g.step(1 / 60, false);
  expect(g.stacks).toHaveLength(1);
  expect(g.stacks[0]?.fall).toBe(0);
  expect(g.loose).toHaveLength(1);
});

it('keeps a ball rolled in the lower snowbank down there, until the hand lifts it over the edge', () => {
  const { g, tick } = scene(false);
  expect(g.press({ x: 0, y: 510 }, 5, 0)).toBe(true);
  for (let x = 0; x <= 200; x += 5) {
    g.move({ x, y: 510 }, 0);
    g.gather({ x, y: 510 }, 400, 5, 0);
    tick(1 / 60);
    expect(g.held?.y).toBeGreaterThan(400);
  }
  g.move({ x: 200, y: -150 }, 0);
  tick(0.5);
  expect(g.held?.y).toBeLessThan(-140);
  g.move({ x: 200, y: 30 }, 0);
  tick(0.5);
  expect(g.held?.y).toBeLessThan(0);
});

it('makes a ball from a short sweep over the last thin snow, and leaves no heap', () => {
  const { g, tick } = scene();
  g.press({ x: 0, y: -4 }, 5, 0);
  for (let x = 0; x <= 30; x += 3) g.move({ x, y: -4 }, 0);
  tick(0.4);
  expect(g.held?.r).toBeGreaterThan(play.seedRadius);
  g.release();
  tick(1.5);
  expect(g.loose).toHaveLength(1);
  expect(g.loose[0]?.r).toBe(play.sizes.small.radius);
  // A click makes nothing, and the snow stays flat.
  g.press({ x: -200, y: -4 }, 5, 0);
  g.release();
  expect(g.loose).toHaveLength(1);
  for (const x of [-200, 0, 30]) expect(-g.field.surface(x)).toBeLessThan(7);
});

it('calls a clicked snowman into a ride, and still takes one apart with a drag', () => {
  for (const kind of ['car', 'bus', 'sleigh'] as const) {
    const s = scene();
    const { g, tick } = s;
    g.summon(kind);
    tick(4);
    expect(g.ride?.phase).toBe('drive');
    expect(g.ride?.riders).toHaveLength(0);
    // Built while the ride is already there.
    s.drop(-250, -40);
    s.drop(-250, -72);
    const head = g.stacks[0]?.parts[1];
    if (!head) throw new Error('No snowman');
    const at = { x: head.x, y: head.y };
    expect(g.press(at, 5, 0)).toBe(true);
    g.move({ x: at.x + 3, y: at.y }, 0);
    g.release();
    expect(g.stacks[0]?.parts).toHaveLength(2);
    tick(4);
    expect(g.stacks).toHaveLength(0);
    expect(g.ride?.riders).toHaveLength(1);
    s.drop(-250, -40);
    s.drop(-250, -72);
    g.press(at, 5, 0);
    g.move({ x: at.x, y: at.y - 40 }, 0);
    expect(g.held).toBeDefined();
    g.release();
  }
});

it('leaves a clicked snowman on the stage when every seat is taken', () => {
  const s = scene();
  s.g.summon('sleigh');
  s.tick(4);
  for (let i = 0; i < 2; i++) {
    s.drop(-250, -40);
    s.drop(-250, -72);
    s.g.press({ x: -250, y: -60 }, 5, 0);
    s.g.release();
    s.tick(4);
  }
  expect(s.g.ride?.riders).toHaveLength(1);
  expect(s.g.stacks).toHaveLength(1);
  expect(s.g.stacks[0]?.walking).toBe(false);
});

it('flies Santa over while his song plays, with gifts that burst and harm nothing', () => {
  const s = snowman(2, 0);
  const { g, tick } = s;
  s.drop(-150, -30);
  g.inviteSanta(true);
  let [most, burst] = [0, 0];
  for (let i = 0; i < 30 * 60; i++) {
    const before = g.gifts.length;
    g.step(1 / 60, false);
    most = Math.max(most, before);
    if (g.gifts.length < before) burst++;
    expect(g.santa?.y).toBeGreaterThan(-400);
  }
  expect(most).toBeGreaterThan(0);
  expect(burst).toBeGreaterThan(8);
  expect(g.stacks[0]?.parts).toHaveLength(2);
  expect(g.loose).toHaveLength(1);
  // He leaves after the song, and nothing stays behind.
  g.inviteSanta(false);
  tick(8);
  expect(g.santa).toBeUndefined();
  expect(g.gifts).toHaveLength(0);
  expect(g.scraps).toHaveLength(0);
});
