import { fracture, driftFragment, type Fragment } from '../particles/breakage';
import { settleRow } from './row';
import { wish } from '../config/wish';
import { helper as helperConfig, igloo as iglooConfig, life, play as p } from '../config/play';
import {
  dance as danceConfig,
  ride as rideConfig,
  rideSpecs,
  santa as santaConfig,
  tree as treeConfig,
  type RideKind,
} from '../config/rides';
import { createRandom } from '../core/random';
import type { Point } from '../interactions/throw';
import { createField } from '../snow/field';
import { createIgloo, domeContact, findPile, type Igloo } from '../creations/igloo';
import {
  createRide,
  findRow,
  seatOf,
  stepRide,
  type Buried,
  type Ride,
  type Way,
} from '../creations/ride';
import { createTree, findTree, inTree, placesAround, stepTree, type Tree } from '../creations/tree';
import { createSantaFlight, type Gift } from '../creations/santa';
import { createCharms } from '../particles/charms';
import { createWisps } from '../particles/wisps';

export type Ball = Point & {
  r: number;
  vx: number;
  vy: number;
  roll: number;
  grounded: boolean;
  rest: boolean;
  /** Gives each ball its own slightly uneven outline. */
  seed: number;
  /** The two balls it lies between, when it is part of a pile. */
  nest: [Ball, Ball] | undefined;
  /** Put down gently, so it sticks where it lands instead of rolling down a slope. */
  placed: boolean;
  /** Size it is swelling to. */
  goal: number | undefined;
  /** Packed snow it has gathered so far, as an area. Unknown for a ball that never gathered any. */
  snow: number | undefined;
  /** Seconds since it was thrown, while it floats in the air. */
  thrown: number | undefined;
  /** Where a neighbour draws it to. */
  pull: number | undefined;
  /** Position at the previous step, for smooth drawing between steps. */
  px: number;
  py: number;
  /** Flattening after a landing, from 0. */
  squash: number;
};

export type Stack = {
  parts: Ball[];
  age: number;
  fall: number;
  recoil: number;
  direction: number;
  /** Where the face points: left to right and up to down, each from -1 to 1. */
  look: number;
  lookY: number;
  aim: Point;
  /** 0 to 1 while a ball is held just above it. */
  wonder: number;
  phase: number;
  from: Point;
  /** On the way to the car, with the time walked and the height of the current hop. */
  walking: boolean;
  /** Clicked, so it gets into the ride. */
  called: boolean;
  stride: number;
  hop: number;
  /** 0 to 1: both arms up. */
  cheer: number;
  /** Seconds since it began to blow a kiss, or -1. */
  kiss: number;
  /** Seconds it has danced. */
  danced: number;
};
export interface Helper {
  x: number;
  /** 0 below the snow, 1 out of it. */
  up: number;
  /** Seconds of joy left once the snow is cleared, or undefined while it asks. */
  joy: number | undefined;
  age: number;
}
export type Playground = ReturnType<typeof createPlayground>;
const speed = (b: Ball) => Math.hypot(b.vx, b.vy);
/** The size a ball has, or will have once it stops growing. */
const size = (b: Ball) => Math.max(b.r, b.goal ?? 0);
const { small, average, bigger } = p.sizes;
const areaOf = (r: number) => Math.PI * r ** 2 * p.packing;
/** No ball holds more snow than the biggest size. */
const maxArea = areaOf(bigger.radius);
/** The snow a ball holds, which decides its size. */
const snowIn = (b: Ball) => b.snow ?? areaOf(size(b));
/** The size for this much snow: it swells up to small, and then moves up one size at a time. */
function sizeFor(area: number) {
  const r = Math.sqrt(area / (Math.PI * p.packing));
  if (r >= bigger.from) return bigger.radius;
  return r >= average.from ? average.radius : Math.min(r, small.radius);
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const onStage = (x: number) => Math.abs(x) <= p.half;
const ball = (x: number, y: number, r: number, seed: number): Ball => ({
  seed,
  nest: undefined,
  placed: false,
  goal: undefined,
  snow: undefined,
  thrown: undefined,
  pull: undefined,
  px: x,
  py: y,
  squash: 0,
  x,
  y,
  r,
  vx: 0,
  vy: 0,
  roll: 0,
  grounded: false,
  rest: false,
});

export function createPlayground(
  seed: number,
  bankY: (x: number) => number = () => 800,
  /** Visible edges. */
  view: () => readonly [left: number, right: number, top: number] = () => [-700, 700, -400],
  clear = false,
) {
  let random = createRandom(seed);
  let field = createField(clear);
  const loose: Ball[] = [],
    stacks: Stack[] = [],
    bits: Fragment[] = [];
  let held: Ball | undefined;
  let pointer: Point | undefined;
  let collecting = false;
  /** The ball in the hand is being scooped from the lower snowbank. */
  let scooping = false;
  /** Snow taken by this press and how far the hand has gone, until it has made a ball. */
  let fresh: { taken: number; travel: number } | undefined;
  let lifted = 0;
  const grip = { x: 0, y: 0 };
  let climbing = false;
  /** A press on a snowman beside a ride. A click calls it in, and a drag takes it apart. */
  let pressed: { stack: Stack; at: Point; pad: number; lift: number } | undefined;
  /** Snow swept by an open hand, and the ball it has become. */
  let rolled:
    { area: number; at: number; ball: Ball | undefined; ahead: number | undefined } | undefined;
  let idle = 0;
  let time = 0;
  let wishAt: number | undefined;
  let riseAt = 0;
  let calm = false;
  const air = createWisps(createRandom(seed + 1));
  let dome: Igloo | undefined;
  let ride: Ride | undefined;
  let tree: Tree | undefined;
  let helper: Helper | undefined;
  let throttle: { x: Way; y: Way } = { x: 0, y: 0 };
  const float = createCharms(createRandom(seed + 2));
  const flight = createSantaFlight(createRandom(seed + 3));
  /** The song: beats per minute, or 0 in silence, and the beats so far. */
  let bpm = 0;
  let beat = 0;
  let nextNote = 0;
  let settled = 0;
  let grown = 0;
  let rowAge = 0;
  let rowSize = 0;
  let touched = false;
  const buried: Buried[] = [];
  // The row balls passed in this stroke of the open hand, when it last met one, and the strokes done.
  let stroke: { balls: Set<Ball>; at: number; from: number; done: number } | undefined;
  const stackOf = (b: Ball) => stacks.find((s) => s.parts.includes(b));
  function hit(at: Point, pad: number) {
    let closest: Ball | undefined;
    for (const b of [...loose, ...stacks.flatMap((s) => (s.walking ? [] : s.parts))]) {
      const away = distance(at, b) - b.r;
      if (away <= Math.max(5, pad) && (!closest || away < distance(at, closest) - closest.r))
        closest = b;
    }
    return closest;
  }
  const inDome = (a: Point) => dome && a.y < 6 && domeContact(dome, a, 0);
  const snowAt = (a: Point, pad: number) =>
    onStage(a.x) &&
    !inDome(a) &&
    field.surface(a.x) < -1 &&
    a.y >= field.surface(a.x) - pad &&
    a.y <= pad + 8;
  // The passing hand has already melted a little below itself, so allow for that gap.
  const bankAt = (a: Point, pad: number) => a.y >= bankY(a.x) - pad - 8;
  function press(a: Point, pad: number, lift: number, drag = false) {
    if (held || tree?.held) return false;
    touched = lift > 0;
    fresh = undefined;
    wipe(a, a);
    const b = hit(a, pad);
    if (b) {
      const stack = stackOf(b);
      if (stack && ride && ride.phase !== 'fall' && !drag) {
        pressed = { stack, at: a, pad, lift };
        pointer = a;
        return true;
      }
      if (stack) {
        held = b;
        takeFrom(stack, b);
      } else {
        held = b;
        loose.splice(loose.indexOf(b), 1);
      }
      b.nest = b.pull = undefined;
      b.placed = false;
      b.thrown = undefined;
      b.vx = b.vy = 0;
    } else if (tree && inTree(tree, a)) {
      tree.held = true;
      tree.grip = { x: tree.x - a.x, y: tree.y - a.y };
      tree.vx = tree.vy = 0;
      pointer = a;
      return true;
    } else if (snowAt(a, pad) && loose.length + stacks.length * 3 < p.maxBalls) {
      fresh = { taken: field.carve(a.x, a.y), travel: 0 };
      held = ball(a.x, a.y, p.seedRadius, random() * 10);
      collecting = true;
    } else if (bankAt(a, pad) && loose.length + stacks.length * 3 < p.maxBalls) {
      fresh = { taken: 0, travel: 0 };
      held = ball(a.x, a.y, p.seedRadius, random() * 10);
      scooping = true;
    } else return false;
    grip.x = b ? b.x - a.x : 0;
    grip.y = b ? b.y - a.y + lift : 0;
    climbing = false;
    rolled = undefined;
    pointer = a;
    move(a, lift);
    return true;
  }
  function move(a: Point, lift: number) {
    const prev = pointer ?? a;
    pointer = a;
    idle = 0;
    touched = lift > 0;
    lifted = lift;
    if (tree?.held) return;
    if (pressed) {
      const { at, pad, lift: raised } = pressed;
      if (distance(at, a) < rideConfig.callPx) return;
      pressed = undefined;
      press(at, pad, raised, true);
      pointer = a;
    }
    if (!held) {
      wipe(prev, a);
      // A waving hand leaves the snow under the row alone.
      if (!touched && !stroke) sweep(prev, a);
      return;
    }
    const b = held;
    if (fresh) fresh.travel += distance(a, prev);
    if (collecting) {
      const travel = distance(a, prev);
      const count = Math.ceil(travel / p.sampleSpacing);
      let area = snowIn(b);
      for (let i = 1; i <= count; i++) {
        const x = prev.x + ((a.x - prev.x) * i) / count;
        const y = prev.y + ((a.y - prev.y) * i) / count;
        // Keep contact through the shallow trench left behind the leading edge.
        if (!onStage(x) || y > lift + 24 || y < field.surface(x) - Math.max(p.liftOff, b.r)) {
          collecting = false;
          break;
        }
        const cleared = field.carve(x, y - lift);
        if (fresh) fresh.taken += cleared;
        const thin = field.surface(x) < -1 ? p.thinPerPixel : 0;
        const share = travel / count;
        area += Math.min(
          Math.max(0, maxArea - area),
          Math.max(thin * share, Math.min(cleared, p.areaPerPixel * share)),
        );
        spray({ x, y: Math.min(y, field.surface(x)) }, cleared, Math.sign(prev.x - a.x));
      }
      b.snow = area;
      b.goal = Math.max(size(b), sizeFor(area));
    }
  }
  /** Snow melted from the lower snowbank: some of it flies up, and a scooping hand packs the rest. */
  function gather(at: Point, cleared: number, dx: number, dy: number) {
    spray(at, cleared, -Math.sign(dx));
    if (!held || !scooping) return;
    const more = Math.min(cleared, p.areaPerPixel * Math.hypot(dx, dy));
    held.snow = Math.max(snowIn(held), Math.min(maxArea, snowIn(held) + more));
    held.goal = Math.max(size(held), sizeFor(held.snow));
  }
  /** An open hand melts the snow it touches and rolls what it gathers along in front of it. */
  function sweep(from: Point, to: Point) {
    const travel = distance(from, to);
    const under = hit(to, 0);
    if (!travel || (under && under !== rolled?.ball)) return;
    const count = Math.ceil(travel / p.sampleSpacing);
    const way = Math.sign(to.x - from.x);
    for (let i = 1; i <= count; i++) {
      const x = from.x + ((to.x - from.x) * i) / count;
      const y = from.y + ((to.y - from.y) * i) / count;
      // Only at the snow itself. A hand down inside the panel leaves it alone.
      if (y > p.overhang || !snowAt({ x, y }, p.reach)) continue;
      const cleared = field.carve(x, y);
      if (cleared < 1) continue;
      spray({ x, y: Math.min(y, field.surface(x)) }, cleared, -way);
      rolled ??= { area: 0, at: time, ball: undefined, ahead: undefined };
      rolled.at = time;
      rolled.area += Math.min(cleared, (p.areaPerPixel * travel) / count);
    }
    if (!rolled || !way) return;
    const area = Math.min(maxArea, rolled.area);
    const r = sizeFor(area);
    if (rolled.ball && loose.includes(rolled.ball)) {
      const b = rolled.ball;
      b.snow = Math.max(snowIn(b), area);
      b.goal = Math.max(size(b), r);
      // It never gets pushed off the edge of the stage.
      const edge = p.half - b.r;
      const ahead = Math.max(-edge, Math.min(edge, to.x + way * b.r * 0.4));
      rolled.ahead = undefined;
      // Push it, never pull it. A hand that turns round leaves it behind.
      const level = Math.abs(to.y - b.y) < b.r + p.reach && to.y <= p.overhang;
      if (level && (ahead - b.x) * way > 0 && Math.abs(ahead - b.x) < p.rollLeadPx) {
        rolled.ahead = ahead;
        rolled.at = time;
      }
    } else if (!rolled.ball && r >= p.rollRadius && loose.length + stacks.length * 3 < p.maxBalls) {
      const { x } = to;
      if (!onStage(x) || to.y > p.overhang) return;
      // It swells out of the snow instead of popping up.
      rolled.ball = ball(x, field.support(x, r / 2), r / 2, random() * 10);
      rolled.ball.goal = r;
      rolled.ball.vx = way * 60;
      rolled.ball.grounded = true;
      loose.push(rolled.ball);
    }
  }
  /** Roll the ball in front of an open hand up to it, without a jerk. */
  function push(dt: number) {
    const b = rolled?.ball;
    if (!b || rolled?.ahead === undefined || !loose.includes(b)) return;
    const gap = rolled.ahead - b.x;
    if (Math.abs(gap) < 1) {
      rolled.ahead = undefined;
      return;
    }
    const goal = Math.sign(gap) * Math.min(p.rollMaxPxPerS, Math.abs(gap) * 14);
    b.vx += (goal - b.vx) * (1 - Math.exp(-p.rollEasePerS * dt));
    b.rest = b.placed = false;
    b.pull = undefined;
  }
  /** Swell towards the snow a ball has gathered, and small ones to a normal size once let go. */
  function swell(b: Ball, dt: number) {
    if (b !== held && b !== rolled?.ball && size(b) < small.radius) b.goal = small.radius;
    if (b.goal === undefined) return;
    b.r += Math.max(0, b.goal - b.r) * (1 - Math.exp(-p.growPerS * dt));
    if (b.goal - b.r < 0.05) {
      b.r = Math.max(b.r, b.goal);
      b.goal = undefined;
    }
  }
  /** The held ball follows the hand. It stops at anything solid, and climbs over it when pushed on. */
  function carry(b: Ball, dt: number) {
    if (!pointer) return;
    const fade = Math.exp(-p.settleInHandPerS * dt);
    grip.x *= fade;
    grip.y *= fade;
    const goal = { x: pointer.x + grip.x, y: pointer.y - lifted + grip.y };
    // A ball from the lower snowbank stays down there until the hand has lifted it over the edge.
    const above = !onStage(b.x) ? b.y <= 0 : b.y <= field.support(b.x, b.r) + p.overhang;
    if (above && onStage(goal.x)) goal.y = Math.min(goal.y, field.support(goal.x, b.r));
    const share = 1 - Math.exp(-p.followPerS * dt);
    const dx = (goal.x - b.x) * share;
    let dy = (goal.y - b.y) * share;
    if (climbing) dy = Math.min(dy, -p.climbPxPerS * dt);
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (b.r * 0.3)));
    const x0 = b.x;
    climbing = false;
    for (let i = 0; i < count; i++) {
      b.x += dx / count;
      b.y += dy / count;
      for (const o of [...loose, ...stacks.flatMap((s) => s.parts)]) {
        if (speed(o) > p.hitSpeed || o === rolled?.ball) continue;
        const reach = (b.r + o.r) * 0.93;
        const d = distance(b, o);
        if (d >= reach) continue;
        const nx = d ? (b.x - o.x) / d : 0;
        const ny = d ? (b.y - o.y) / d : -1;
        b.x = o.x + nx * reach;
        b.y = o.y + ny * reach;
        const beyond = goal.x - b.x;
        if (beyond * nx < 0 && Math.abs(beyond) > b.r * p.climbReach) climbing = true;
      }
      const wall = dome && domeContact(dome, b, b.r * 0.86);
      if (wall) {
        b.x = wall.x;
        b.y = wall.y;
        const beyond = goal.x - b.x;
        if (beyond * wall.nx < 0 && Math.abs(beyond) > b.r * p.climbReach) climbing = true;
      }
      if (above && onStage(b.x)) b.y = Math.min(b.y, field.support(b.x, b.r));
    }
    b.roll += (b.x - x0) / (b.r * 2.5);
    b.squash *= Math.exp(-dt * 12);
  }
  /** Chunks thrown up behind a digging hand. */
  function spray(at: Point, cleared: number, back: number) {
    const count = Math.floor(cleared * p.sprayPerArea * (calm ? 0.2 : 1) + random());
    for (let i = 0; i < count && bits.length < p.maxBits; i++) {
      const size = random();
      bits.push({
        x: at.x + (random() - 0.5) * 26,
        y: at.y - random() * 12,
        vx: back * (20 + random() * 150) + (random() - 0.5) * 60,
        vy: -90 - random() * 230,
        r: 0.8 + size * size * 2.6,
        area: 0,
        depth: 1,
        fine: size < 0.45,
        age: 0.3 + random() * 0.5,
        roll: random() * 6,
        spin: (random() - 0.5) * 16,
      });
    }
  }
  /** An open hand opens the igloo door, and a wave there and back along a row of balls makes a ride. */
  function wipe(from: Point, to: Point) {
    if (dome && dome.door < 0 && dome.age > iglooConfig.formS && inDome(to)) dome.door = 0;
    if (stroke && time - stroke.at > rideConfig.strokeS) stroke = undefined;
    if (ride && ride.phase !== 'drive') return;
    const row = findRow(loose);
    // A ball that is nudged for a moment does not spoil the wave.
    if (!row) return;
    for (const b of row) {
      const slack = b.r * rideConfig.waveSlack;
      const low = Math.min(from.x, to.x) - slack;
      const high = Math.max(from.x, to.x) + slack;
      if (b.x < low || b.x > high || Math.abs(to.y - b.y) > rideConfig.wavePx) continue;
      stroke ??= { balls: new Set(), at: time, from: b.x, done: 0 };
      stroke.balls.add(b);
      stroke.at = time;
      // The hand is waving now, so it stops rolling snow.
      rolled = undefined;
    }
    if (!stroke || !row.every((b) => stroke?.balls.has(b))) return;
    const way = to.x < stroke.from ? -1 : 1;
    if (stroke.done + 1 >= rideConfig.waves) buildRide(row, way);
    else stroke = { balls: new Set(), at: time, from: to.x, done: stroke.done + 1 };
  }
  function buildRide(row: Ball[], way: 1 | -1) {
    dismiss();
    for (const b of row) loose.splice(loose.indexOf(b), 1);
    const middle = row.reduce((sum, b) => sum + b.x, 0) / row.length;
    for (const b of row) puff(b);
    const kind = row.length >= rideConfig.busBalls ? 'bus' : 'car';
    ride = createRide(kind, middle, way, { x: middle, y: 0 }, row);
    stroke = undefined;
    rowAge = 0;
  }
  const beside = (b: Ball) =>
    loose.some(
      (o) => o !== b && o.rest && Math.abs(o.y - b.y) < b.r && distance(o, b) < (o.r + b.r) * 1.3,
    );
  function target(b: Ball) {
    for (const base of [
      ...loose,
      ...stacks.flatMap((s) => (s.parts.length === 2 && !s.fall ? s.parts.slice(-1) : [])),
    ]) {
      if (base === b || !base.rest || b.r > base.r * 1.42 || b.r < base.r * 0.44) continue;
      const gap = base.y - b.y;
      if (
        Math.abs(base.x - b.x) <
          (base.nest || beside(base) ? base.r * 0.4 : Math.max(20, base.r)) &&
        gap >= base.r * 0.35 &&
        gap < base.r + b.r + 31
      )
        return base;
    }
    return undefined;
  }
  /** Where a ball rests on two others, or undefined when they are too far apart. */
  function crook(b: Ball, a: Ball, c: Ball) {
    const [left, right] = a.x < c.x ? [a, c] : [c, a];
    const r1 = (left.r + b.r) * (1 - p.nestOverlap);
    const r2 = (right.r + b.r) * (1 - p.nestOverlap);
    const d = distance(left, right);
    if (d >= (r1 + r2) * 0.97 || d < Math.abs(r1 - r2) + 1) return undefined;
    const along = (d * d + r1 * r1 - r2 * r2) / (2 * d);
    const up = Math.sqrt(Math.max(0, r1 * r1 - along * along));
    const [ux, uy] = [(right.x - left.x) / d, (right.y - left.y) / d];
    return { x: left.x + ux * along + uy * up, y: left.y + uy * along - ux * up };
  }
  /** The free hollow between two resting balls that a released ball is meant for. */
  function hollow(b: Ball) {
    let best: { nest: [Ball, Ball]; away: number } | undefined;
    const still = loose.filter((o) => o.rest);
    for (const [i, a] of still.entries())
      for (const c of still.slice(i + 1)) {
        // Both on the same level of the pile, which may lean with the snow.
        if (!a.nest !== !c.nest || Math.abs(a.y - c.y) > a.r + c.r) continue;
        const seat = crook(b, a, c);
        if (!seat || seat.y > (a.y + c.y) / 2 - b.r * 0.3) continue;
        const [dx, dy] = [Math.abs(seat.x - b.x), seat.y - b.y];
        if (dx > b.r * p.nestReach || dy < -b.r * 0.6 || dy > b.r * 2.6) continue;
        if (still.some((o) => o !== a && o !== c && distance(o, seat) < (o.r + b.r) * 0.72))
          continue;
        const away = Math.hypot(dx, dy);
        if (!best || away < best.away) best = { nest: [a, c], away };
      }
    return best;
  }
  /** The place against the nearest neighbour in a row, when a ball is let go close to it. */
  function alongside(b: Ball) {
    let best: number | undefined;
    if (!onStage(b.x) || b.y > 0 || field.support(b.x, b.r) - b.y > b.r * 2) return undefined;
    for (const o of loose) {
      if (!o.rest || o.nest) continue;
      const side = b.x < o.x ? -1 : 1;
      const rise = field.support(o.x + side * (o.r + b.r), b.r) - o.y;
      const span = (o.r + b.r) * (1 - p.contactSlop / 2);
      // On a slope the balls touch at an angle, so they stand closer together.
      const x = o.x + side * Math.sqrt(Math.max((span * 0.6) ** 2, span ** 2 - rise ** 2));
      const taken = loose.some((q) => q !== o && !q.nest && Math.abs(q.x - x) < (q.r + b.r) * 0.6);
      if (taken || Math.abs(x) > p.half - b.r || Math.abs(x - b.x) > b.r * p.rowReach) continue;
      if (best === undefined || Math.abs(x - b.x) < Math.abs(best - b.x)) best = x;
    }
    return best;
  }
  /** Lay a slow ball into the hollow beside the one it touches. */
  function nestle(b: Ball, on: Ball) {
    let best: Ball | undefined;
    for (const c of loose) {
      if (
        c === b ||
        c === on ||
        !c.rest ||
        !c.nest !== !on.nest ||
        Math.abs(c.y - on.y) > c.r + on.r
      )
        continue;
      const seat = crook(b, on, c);
      if (!seat || seat.y > (on.y + c.y) / 2 - b.r * 0.3 || Math.abs(seat.x - b.x) > b.r * 1.5)
        continue;
      // Someone may already lie there.
      if (
        loose.some((o) => o !== b && o !== on && o !== c && distance(o, seat) < (o.r + b.r) * 0.72)
      )
        continue;
      if (!best || Math.abs(c.x - b.x) < Math.abs(best.x - b.x)) best = c;
    }
    if (!best) return false;
    b.nest = [on, best];
    return true;
  }
  function holdNest(b: Ball, dt: number) {
    const seat = b.nest?.every((o) => loose.includes(o)) && crook(b, ...b.nest);
    if (!seat) {
      b.nest = undefined;
      b.rest = false;
      return false;
    }
    const share = 1 - Math.exp(-dt * 26);
    b.x += (seat.x - b.x) * share;
    b.y += (seat.y - b.y) * share;
    b.vx = b.vy = 0;
    b.rest = true;
    b.grounded = false;
    return true;
  }
  const newStack = (parts: Ball[]): Stack => ({
    parts,
    age: 0,
    fall: 0,
    recoil: 0,
    direction: 1,
    phase: random() * 5,
    from: { x: 0, y: 0 },
    look: 0,
    lookY: 0,
    aim: { x: 0, y: 0 },
    wonder: 0,
    walking: false,
    called: false,
    stride: 0,
    hop: 0,
    cheer: 0,
    kiss: -1,
    danced: 0,
  });
  /** Fine powder where something appears or leaves. */
  function puff(at: Point & { r: number }, count = 7) {
    for (let i = 0; i < count && bits.length < p.maxBits; i++) {
      const a = random() * Math.PI * 2;
      const v = 40 + random() * 130;
      bits.push({
        x: at.x + Math.cos(a) * at.r * 0.7,
        y: at.y + Math.sin(a) * at.r * 0.7,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 70,
        r: 1 + random() * 2.4,
        area: 0,
        depth: 1,
        fine: random() < 0.6,
        age: 0.5 + random() * 0.5,
        roll: random() * 6,
        spin: (random() - 0.5) * 12,
      });
    }
  }
  function join(b: Ball, base: Ball) {
    let stack = stackOf(base);
    if (!stack) {
      loose.splice(loose.indexOf(base), 1);
      stack = newStack([base]);
      stacks.push(stack);
    }
    stack.from = { x: b.x, y: b.y };
    stack.parts.push(b);
    stack.age = 0;
    pose(stack);
  }
  function release(vx = 0, vy = 0, cancel = false) {
    if (pressed) {
      if (!cancel && ride && stacks.includes(pressed.stack)) pressed.stack.called = true;
      pressed = undefined;
      return;
    }
    if (tree?.held) {
      tree.held = false;
      tree.vx = Math.max(-500, Math.min(500, vx * 0.5));
      tree.vy = Math.max(-500, Math.min(0, vy * 0.5));
    }
    const b = held;
    held = undefined;
    collecting = scooping = false;
    if (!b) return;
    if (fresh && fresh.travel < p.minSweepPx) {
      // Give back only what was taken, so that a click never leaves a heap.
      deposit(b, fresh.taken);
      return;
    }
    b.vx = vx;
    b.vy = vy;
    // Find its place for the size it is about to have.
    const now = b.r;
    b.goal = Math.max(size(b), small.radius);
    b.r = b.goal;
    const gentle = !cancel && Math.abs(vx) < p.hitSpeed && speed(b) < p.snapSpeed;
    const base = gentle ? target(b) : undefined;
    const between = gentle ? hollow(b) : undefined;
    const onTop = base && {
      x: base.x,
      y: base.y - (base.r + b.r) * (1 - p.joinOverlap),
    };
    const nested = between && (!onTop || between.away < distance(onTop, b) + b.r * p.nestBias);
    if (gentle && !nested && !base) b.pull = alongside(b);
    b.r = now;
    if (nested) {
      b.nest = between.nest;
      loose.push(b);
    } else if (base) join(b, base);
    else {
      b.placed = gentle;
      b.thrown = cancel || gentle ? undefined : 0;
      loose.push(b);
    }
  }
  function deposit(b: Point, area: number) {
    if (!onStage(b.x) || b.y > 40) return;
    // Scatter returning snow over nearby columns to avoid one sharp spike per crumb.
    for (let i = -3; i <= 3; i++)
      field.add(b.x + i * p.spacing, (area * (4 - Math.abs(i))) / (16 * p.spacing));
  }
  function crumble(s: Stack, impulse: number) {
    stacks.splice(stacks.indexOf(s), 1);
    for (const part of s.parts) {
      part.vx = impulse;
      burst(part);
    }
  }
  /** Lift one part out. What it carried drops, and what carried it stays. */
  function takeFrom(s: Stack, b: Ball) {
    const at = s.parts.indexOf(b);
    loosen(s.parts.splice(at).slice(1));
    leaveStanding(s);
  }
  function loosen(parts: Ball[]) {
    for (const part of parts) {
      part.rest = part.grounded = false;
      loose.push(part);
    }
  }
  function leaveStanding(s: Stack) {
    s.fall = s.recoil = 0;
    if (s.parts.length > 1) return;
    stacks.splice(stacks.indexOf(s), 1);
    const [last] = s.parts;
    if (!last) return;
    last.roll = 0;
    last.rest = last.grounded = true;
    loose.push(last);
  }
  function burst(b: Ball) {
    fracture(bits, b, random, calm);
  }
  function strike(s: Stack, b: Ball) {
    const force = speed(b);
    s.direction = b.vx < 0 ? -1 : 1;
    if (force >= p.breakSpeed) {
      // A hard hit takes the struck ball and everything above it. The rest stays.
      const struck = s.parts.reduce((a, c) =>
        distance(c, b) - c.r < distance(a, b) - a.r ? c : a,
      );
      const at = s.parts.indexOf(struck);
      if (at === 0) crumble(s, b.vx * 0.57);
      else {
        for (const part of s.parts.splice(at)) {
          part.vx = b.vx * 0.57;
          burst(part);
        }
        leaveStanding(s);
      }
    } else if (force >= p.toppleSpeed) s.fall = p.recoveryS;
    else s.recoil = 0.36;
    burst(b);
  }
  function pose(s: Stack) {
    const bottom = s.parts[0];
    if (!bottom) return;
    bottom.y = field.support(bottom.x, bottom.r) - s.hop;
    const tilt = s.fall ? Math.min(1, (p.recoveryS - s.fall) / 0.26, s.fall / 0.44) : 0;
    const angle = calm
      ? 0
      : tilt * tilt * (3 - 2 * tilt) * s.direction * 1.49 +
        s.direction * s.recoil * 0.65 * Math.sin((0.36 - s.recoil) * 15) +
        0.028 * Math.sin(time * 1.9 + s.phase) +
        (bpm
          ? Math.min(1, s.danced * 2) * 0.19 * Math.sin(beat * Math.PI + (s.phase % 2) * 0.4)
          : 0);
    let prev = bottom;
    for (const part of s.parts) {
      part.vx = part.vy = 0;
      part.rest = true;
      part.roll = angle;
      if (part === bottom) continue;
      const length = (prev.r + part.r) * (1 - p.joinOverlap);
      part.x = prev.x + length * Math.sin(angle);
      part.y = prev.y - length * Math.cos(angle);
      if (!calm && part === s.parts.at(-1) && s.age < p.joinS) {
        const t = s.age / p.joinS;
        const remaining = (1 - t) ** 3;
        part.x += (s.from.x - part.x) * remaining;
        part.y += (s.from.y - part.y) * remaining + Math.sin(t * Math.PI) * part.r * 0.13;
      }
      prev = part;
    }
  }
  function advance(b: Ball, dt: number) {
    const before = b.y;
    const supported = b.grounded;
    const wasResting = b.rest;
    b.grounded = false;
    // A ball that rolls on the snow, or under a hand, is never hard enough to break.
    const rolling = b === rolled?.ball || (supported && b.thrown === undefined);
    if (Math.abs(b.vx) > p.hitSpeed) {
      b.placed = false;
      b.pull = undefined;
    }
    if (b.pull !== undefined) {
      const step = (b.pull - b.x) * (1 - Math.exp(-p.pullPerS * dt));
      b.x += step;
      b.roll += step / b.r;
      if (Math.abs(b.pull - b.x) < 0.5) b.pull = undefined;
    }
    b.x += b.vx * dt;
    if (supported || b.y > 0) b.thrown = undefined;
    // A throw keeps its force at first, and then the air slows it down.
    if (b.thrown !== undefined && (b.thrown += dt) > p.airDragAfterS)
      b.vx *= Math.exp(-p.airDragPerS * dt);
    const rise = b.thrown !== undefined ? Math.min(1, Math.max(0, -b.vy) / p.floatSpeed) : 1;
    b.y += (b.vy += (p.floatGravity + (p.gravity - p.floatGravity) * rise) * dt) * dt;
    b.roll += ((b.vx * dt) / b.r) * (supported ? p.slipSpin : 1);
    b.rest = false;
    const wall = dome && domeContact(dome, b, b.r * 0.86);
    if (dome && wall) {
      if (speed(b) >= p.breakSpeed && !rolling) {
        burst(b);
        dome.shake = 0.35;
        if (++dome.hits >= iglooConfig.hits) breakDome(dome);
        return false;
      }
      b.x = wall.x;
      b.y = wall.y;
      const into = Math.min(0, b.vx * wall.nx + b.vy * wall.ny);
      b.vx -= wall.nx * into;
      b.vy -= wall.ny * into;
    }
    for (const other of [...loose, ...stacks.flatMap((s) => s.parts)]) {
      if (other === b || (speed(other) >= p.breakSpeed && speed(b) < p.breakSpeed)) continue;
      const d = distance(b, other);
      if (d >= b.r + other.r) continue;
      const stack = stackOf(other);
      // A resting ball leaves slow contacts to the ball that moves.
      if (wasResting && !stack && speed(other) < p.toppleSpeed) continue;
      const nx = d ? (b.x - other.x) / d : 1,
        ny = d ? (b.y - other.y) / d : 0;
      const closing = (other.vx - b.vx) * nx + (other.vy - b.vy) * ny;
      if (!stack && supported && other.grounded && Math.abs(b.vx) < p.breakSpeed) continue;
      if (
        b.vy > 0 &&
        Math.abs(b.vx) < p.hitSpeed &&
        speed(b) < p.snapSpeed &&
        ny < -0.65 &&
        target(b) === other
      ) {
        join(b, other);
        return false;
      }
      if (stack && speed(b) >= p.hitSpeed && !rolling) {
        strike(stack, b);
        return false;
      }
      if (speed(b) >= p.breakSpeed && !rolling) {
        burst(b);
        return false;
      }
      if (stack && closing > 25) {
        stack.direction = b.vx < 0 ? -1 : 1;
        stack.recoil = 0.22;
      }
      if (
        !stack &&
        !supported &&
        ny < -0.2 &&
        other.rest &&
        Math.abs(b.vx) < p.toppleSpeed &&
        speed(b) < p.breakSpeed &&
        nestle(b, other)
      )
        return true;
      const mass = b.r ** 2,
        otherMass = other.r ** 2;
      // A resting ball holds its place against anything but a hard hit, so rows and piles stay put.
      const anchored = stack !== undefined || (other.rest && speed(b) < p.toppleSpeed);
      const share = anchored ? 1 : otherMass / (mass + otherMass);
      const correction = b.r + other.r - d;
      b.x += nx * correction * share;
      b.y += ny * correction * share;
      if (!anchored) {
        other.x -= nx * correction * (1 - share);
        other.y -= ny * correction * (1 - share);
      }
      if (closing > 0) {
        const impulse = closing * (1 + p.restitution);
        b.vx += nx * impulse * share;
        b.vy += ny * impulse * share;
        if (!anchored) {
          other.vx -= nx * impulse * (1 - share);
          other.vy -= ny * impulse * (1 - share);
          other.rest = false;
        }
      }
    }
    if (onStage(b.x) && before <= 0) {
      const ground = field.support(b.x, b.r);
      if (b.y >= ground || (supported && b.y >= ground - 1.5)) {
        b.grounded = true;
        const slope = field.slope(b.x, b.r);
        const normalSpeed = (b.vy - b.vx * slope) / Math.hypot(1, slope);
        if (!supported)
          b.squash = Math.min(p.maxSquash, Math.max(0, normalSpeed) * p.squashPerSpeed);
        if (speed(b) >= p.breakSpeed && !rolling) {
          burst(b);
          return false;
        }
        if (normalSpeed > p.dentSpeed) field.scoop(b.x, b.r * 4);
        b.y = field.support(b.x, b.r);
        // Project velocity (including gravity) onto the tangent and bleed energy into snow.
        const along =
          (b.vx + slope * (normalSpeed > p.landingSpeed ? b.vy * p.landingTransfer : b.vy)) /
          (1 + slope * slope);
        const friction = (p.gravity * p.rollingResistance * dt) / (1 + slope * slope);
        b.vx =
          Math.sign(along) *
          Math.max(0, Math.abs(along) - friction) *
          Math.exp(-p.rollingDrag * dt);
        if (
          b.placed ||
          (Math.abs(b.vx) < p.restSpeed && Math.abs(slope) < p.staticSlope * (wasResting ? 1.4 : 1))
        ) {
          b.vx = 0;
          b.rest = true;
        }
        b.vy = b.vx * slope;
      }
    }
    if (b.y + b.r >= bankY(b.x)) {
      burst(b);
      return false;
    }
    return Math.abs(b.x) < 10000;
  }
  function breakDome(d: Igloo) {
    dome = undefined;
    for (const [dx, y, r] of [
      [-52, -26, 24],
      [0, -30, 26],
      [52, -26, 24],
      [-26, -68, 22],
      [26, -68, 22],
    ] as const)
      burst(ball(d.x + dx, y, r, 0));
  }
  function crash(c: Ride) {
    ride = undefined;
    for (const s of stacks) s.walking = s.called = false;
    for (const dx of [-34, 0, 34])
      burst({ ...ball(c.x + dx, c.y - 24, 24, 0), vx: c.vx * 0.6, vy: -120 });
    const [left, right] = view();
    const spread = 40;
    const width = spread * (c.riders.length - 1);
    const start = Math.max(left + 24, Math.min(right - 24 - width, c.x - width / 2));
    c.riders.forEach(({ stack, r }, i) => {
      buried.push({
        x: start + i * spread,
        r,
        stack,
        age: -0.7 - ((i * 2) % Math.max(1, c.riders.length)) * 0.24,
      });
    });
  }
  /** Send the ride away in a cloud of powder. Its riders stay on the stage. */
  function dismiss() {
    if (!ride) return;
    const { riders, x, y } = ride;
    for (const dx of [-70, -25, 25, 70]) puff({ x: x + dx, y: y - 40, r: 34 }, 14);
    const width = 44 * (riders.length - 1);
    const limit = p.half - 24;
    const start = Math.max(-limit, Math.min(limit - width, x - width / 2));
    riders.forEach(({ stack }, i) => {
      const [body] = stack.parts;
      if (!body) return;
      body.x = start + i * 44;
      stack.kiss = -1;
      stack.cheer = 1;
      pose(stack);
      stacks.push(stack);
    });
    for (const s of stacks) {
      s.walking = s.called = false;
      s.kiss = -1;
    }
    ride = undefined;
  }
  function summon(kind: RideKind) {
    const same = ride?.kind === kind;
    dismiss();
    if (same) return;
    const room = p.half - rideSpecs[kind].width / 2;
    const at = dome ? -Math.sign(dome.x || 1) * room : kind === 'sleigh' ? 40 : 0;
    ride = createRide(kind, at, 1, { x: view()[0] - 160, y: -300 });
  }
  function plant() {
    if (tree) {
      puff({ x: tree.x, y: tree.y - 60, r: 50 }, 40);
      tree = undefined;
      return;
    }
    // The widest gap between snowmen.
    const taken = stacks.map((s) => s.parts[0]?.x ?? 0);
    const free = (x: number) => Math.min(200, ...taken.map((t) => Math.abs(t - x)));
    const spots = [0, 60, -60, 120, -120, 180, -180, 240, -240];
    tree = createTree(spots.reduce((a, b) => (free(b) > free(a) + 8 ? b : a)));
  }
  function stepCreations(dt: number) {
    if (dome) {
      dome.age += dt;
      dome.shake = Math.max(0, dome.shake - dt);
      if (dome.door >= 0) dome.door += dt;
    } else {
      const pile = findPile(loose);
      settled = pile ? settled + dt : 0;
      if (pile && settled > iglooConfig.settleS) {
        for (const b of pile) loose.splice(loose.indexOf(b), 1);
        dome = createIgloo(pile);
        settled = 0;
      }
    }
    if (ride) {
      const world = {
        stacks,
        surface: field.surface,
        bankY,
        view,
        calm,
        throttle,
        charm: float.add,
      };
      const landing = ride.phase === 'arrive';
      if (stepRide(ride, dt, world)) crash(ride);
      else if (landing && ride.phase === 'board')
        for (const dx of [-60, 0, 60]) puff({ x: ride.x + dx, y: ride.y, r: 14 }, 8);
      else if (ride.phase === 'drive' && ride.kind !== 'sleigh' && Math.abs(ride.vx) > 30) {
        const nose = ride.x + (Math.sign(ride.vx) * rideSpecs[ride.kind].width) / 2;
        for (const b of [...loose])
          if (b.rest && Math.abs(b.x - nose) < b.r + 8) {
            loose.splice(loose.indexOf(b), 1);
            burst(b);
          }
      }
    }
    const row = findRow(loose);
    const same = row?.length === rowSize;
    rowSize = row?.length ?? 0;
    if (!ride && touched && !held) {
      // Every ball added starts the wait again, so that there is time for a bus.
      rowAge = same ? rowAge + dt : 0;
      if (row && rowAge > rideConfig.touchWaitS) buildRide(row, 1);
    } else rowAge = 0;
    const pile = tree?.held ? undefined : findTree(loose);
    grown = pile ? grown + dt : 0;
    if (pile && grown > treeConfig.settleS) {
      for (const b of pile) {
        loose.splice(loose.indexOf(b), 1);
        puff(b);
      }
      tree = createTree(pile.slice(0, 3).reduce((sum, b) => sum + b.x, 0) / 3, pile);
      grown = 0;
    }
    for (let i = buried.length - 1; i >= 0; i--) {
      const b = buried[i];
      if (b && (b.age += dt) > rideConfig.buriedS) buried.splice(i, 1);
    }
  }
  /** A gift bursts on the first thing it meets, and harms nothing. */
  function giftHits(g: Gift) {
    if (g.y + g.r >= (onStage(g.x) && g.py <= 0 ? field.surface(g.x) : bankY(g.x))) return true;
    if (dome && domeContact(dome, g, g.r * 0.6)) return true;
    return [...loose, ...stacks.flatMap((s) => s.parts)].some(
      (b) => distance(b, g) < b.r + g.r * 0.6,
    );
  }
  function openGift(g: Gift) {
    puff(g, calm ? 5 : 16);
    for (let i = 0; i < (calm ? 2 : 6); i++)
      float.add('sparkle', g, {
        vx: (random() - 0.5) * 130,
        vy: -30 - random() * 80,
        size: 7 + random() * 6,
        life: 0.7 + random() * 0.6,
      });
    for (const s of stacks)
      if (Math.abs((s.parts[0]?.x ?? 0) - g.x) < santaConfig.joyPx) s.cheer = 1.6;
  }
  function stepHelper(dt: number) {
    if (!helper) {
      if (!field.full || ride || stacks.some((s) => Math.abs(s.parts[0]?.x ?? 0) < 34)) return;
      helper = { x: 0, up: 0, joy: undefined, age: 0 };
    }
    helper.age += dt;
    if (!field.full || ride) helper.joy ??= ride ? 0 : helperConfig.happyS;
    if (helper.joy !== undefined) helper.joy -= dt;
    const out = helper.joy === undefined || helper.joy > 0 ? 1 : -1;
    helper.up = Math.max(0, Math.min(1, helper.up + (out * dt) / helperConfig.riseS));
    if (out < 0 && !helper.up) helper = undefined;
  }
  /** What the snowmen do together: gather round the tree and dance. */
  function stepCrowd(dt: number) {
    const boarding = ride && ride.phase !== 'drive';
    const places = tree?.rest && !boarding ? placesAround(tree, stacks) : undefined;
    if (bpm) beat += (dt * bpm) / 60;
    for (const s of stacks) {
      if (s.walking) continue;
      s.hop = 0;
      s.cheer = Math.max(0, s.cheer - dt * 1.2);
      const body = s.parts[0];
      const place = places?.get(s);
      if (body && place !== undefined && !s.fall) {
        const away = place - body.x;
        if (Math.abs(away) > 5) {
          s.stride += dt;
          body.x += Math.sign(away) * Math.min(Math.abs(away), treeConfig.strollPxPerS * dt);
          if (!calm) s.hop = Math.abs(Math.sin(s.stride * 5)) * 4;
        }
      }
      if (bpm && !s.fall) {
        s.danced += dt;
        const style = Math.floor(s.phase * 3) % 3;
        const pulse = Math.abs(Math.sin((beat * Math.PI) / (style === 1 ? 2 : 1)));
        if (!calm) s.hop = Math.max(s.hop, pulse * (style === 1 ? 13 : 7) * Math.min(1, s.danced));
        s.cheer = Math.max(s.cheer, 0.55 + 0.45 * Math.sin(beat * Math.PI * 0.5 + s.phase));
      } else s.danced = 0;
    }
    if (!bpm || calm || time < nextNote) return;
    nextNote = time + danceConfig.noteEveryS * (0.6 + random());
    const heads = [
      ...stacks.map((s) => s.parts.at(-1)),
      ...(ride?.riders.map((_, i) => ride && { ...seatOf(ride, i), r: 14 }) ?? []),
    ];
    const at = heads[Math.floor(random() * heads.length)];
    if (at)
      float.add(
        'note',
        { x: at.x + (random() - 0.5) * 40, y: at.y - at.r - 6 },
        { vx: (random() - 0.5) * 30, vy: -34 - random() * 16, size: 10, life: 1.9 },
      );
  }
  /** Everybody watches the ball in the hand first, then a flying one, then the hand itself. */
  function attention(): Point | undefined {
    if (held) return held;
    if (tree && (tree.held || !tree.rest)) return { x: tree.x, y: tree.y - 80 };
    let fastest: Ball | undefined;
    for (const b of loose)
      if (speed(b) > life.noticeSpeed && (!fastest || speed(b) > speed(fastest))) fastest = b;
    if (fastest) return fastest;
    if (ride && (ride.phase !== 'drive' || ride.kind === 'sleigh'))
      return { x: ride.x + ride.facing * 80, y: ride.y - 80 };
    if (flight.santa) return flight.santa;
    return idle < life.attentionS ? pointer : undefined;
  }
  /** Turn the face smoothly towards a point. Two filters in a row ease both the start and the end. */
  function gaze(s: Stack, at: Point | undefined, dt: number) {
    const head = s.parts.at(-1);
    if (!head) return;
    let [x, y] = [Math.sin(s.phase * 7 + time * 0.4) * 0.6, 0.1];
    if (at) {
      const [dx, dy] = [at.x - head.x, at.y - head.y];
      const length = Math.hypot(dx, dy, life.gazePx);
      [x, y] = [dx / length, dy / length];
    }
    const share = 1 - Math.exp(-dt * life.gazePerS);
    s.aim.x += (x - s.aim.x) * share;
    s.aim.y += (y - s.aim.y) * share;
    if (!s.walking) s.look += (s.aim.x - s.look) * share;
    s.lookY += (s.aim.y - s.lookY) * share;
    const near = held && held.y < head.y && distance(held, head) < life.wonderPx;
    s.wonder += ((near ? 1 : 0) - s.wonder) * share;
  }
  function step(dt: number, reduced: boolean) {
    for (const b of [...loose, ...stacks.flatMap((s) => s.parts), ...(held ? [held] : [])]) {
      b.px = b.x;
      b.py = b.y;
    }
    calm = reduced;
    time += dt;
    if (wishAt !== undefined && time - wishAt >= wish.durationS) wishAt = undefined;
    idle += dt;
    if (rolled && time - rolled.at > p.rollPauseS) rolled = undefined;
    // The ground below an igloo stays low, so new snow never buries it.
    const [middle, half] = [dome?.x ?? 0, dome ? iglooConfig.width / 2 : -1];
    field.settle(dt, (x) => (Math.abs(x - middle) < half ? 6 : Infinity));
    push(dt);
    for (const b of [...loose, ...stacks.flatMap((s) => s.parts), ...(held ? [held] : [])])
      swell(b, dt);
    if (held) carry(held, dt);
    air.step(dt, field.columns, calm);
    stepCreations(dt);
    if (tree && !stepTree(tree, dt, pointer, field.surface, bankY)) {
      puff({ x: tree.x, y: tree.y - 30, r: 40 }, 40);
      tree = undefined;
    }
    stepHelper(dt);
    stepCrowd(dt);
    float.step(dt);
    flight.step(dt, { view, calm, hits: giftHits, onBurst: openGift });
    const watched = attention();
    for (const s of stacks) {
      s.age += dt;
      s.recoil = Math.max(0, s.recoil - dt);
      s.fall = Math.max(0, s.fall - dt);
      gaze(s, watched, dt);
      pose(s);
    }
    for (const b of [...loose]) {
      if (!loose.includes(b)) continue;
      b.squash *= Math.exp(-dt * 12);
      if (b.nest && holdNest(b, dt)) continue;
      // Short substeps keep fast throws inside their own diameter.
      const count = Math.ceil(((speed(b) + p.gravity * dt) * dt) / b.r);
      for (let i = 0; i < count; i++) {
        if (!advance(b, dt / count)) {
          loose.splice(loose.indexOf(b), 1);
          break;
        }
        if (b.nest) break;
      }
    }
    settleRow(loose, field);
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      if (!b) continue;
      driftFragment(b, dt);
      const landed = b.vy > 0 && onStage(b.x) && b.y >= field.surface(b.x) && b.y < 10;
      if (landed) deposit(b, b.area);
      if (landed || b.age >= p.fragmentLifeS || b.y >= bankY(b.x)) bits.splice(i, 1);
    }
  }
  function reset() {
    random = createRandom(seed);
    field = createField(clear);
    loose.length = stacks.length = bits.length = 0;
    held = pressed = pointer = dome = ride = stroke = rolled = tree = helper = undefined;
    float.charms.length = 0;
    flight.clear();
    throttle = { x: 0, y: 0 };
    buried.length = 0;
    air.clear();
    collecting = scooping = false;
    time = idle = 0;
    wishAt = undefined;
  }
  return {
    reset,
    makeWish() {
      // A second wish during the exit reverses the descent from the current pose.
      const progress =
        wishAt === undefined ? 0 : Math.min(time - riseAt, wish.durationS - (time - wishAt));
      riseAt = time - progress;
      wishAt = time;
    },
    get wishRiseAge() {
      return time - riseAt;
    },
    get wishAge() {
      return wishAt === undefined ? undefined : time - wishAt;
    },
    viewEdges: view,
    get field() {
      return field;
    },
    loose,
    stacks,
    bits,
    buried,
    wisps: air.wisps,
    get dome() {
      return dome;
    },
    get ride() {
      return ride;
    },
    get tree() {
      return tree;
    },
    /** Balls in the longest finished row, or 0. */
    get rowSize() {
      return rowSize;
    },
    get helper() {
      return helper;
    },
    get beat() {
      return bpm ? beat : undefined;
    },
    charms: float.charms,
    gifts: flight.gifts,
    scraps: flight.scraps,
    get santa() {
      return flight.santa;
    },
    /** Santa flies over while this is on. */
    inviteSanta: (on: boolean) => {
      flight.invite(on, view()[0]);
    },
    summon,
    plant,
    /** Snowmen dance at this many beats per minute. 0 stops them. */
    dance: (perMinute: number) => {
      bpm = perMinute;
      beat = 0;
    },
    bankY,
    press,
    move,
    release,
    step,
    overSnow: (a: Point) => !hit(a, 6) && (snowAt(a, 0) || bankAt(a, 0)),
    hover: (a: Point, pad: number) =>
      !!hit(a, pad) || (tree !== undefined && inTree(tree, a)) || snowAt(a, pad) || bankAt(a, pad),
    gather,
    /** A hand that carries a finished ball leaves the lower snowbank alone. */
    get digsBank() {
      return !held || scooping;
    },
    /** Left and right, and up and down. A car takes up as forwards and down as reverse. */
    drive: (x: Way, y: Way = 0) => {
      throttle = { x, y };
    },
    leave: () => {
      pointer = undefined;
    },
    get pointer() {
      return pointer;
    },
    get held() {
      return held;
    },
    get time() {
      return time;
    },
    get calm() {
      return calm;
    },
  };
}
