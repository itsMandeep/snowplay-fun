import { play } from '../config/play';
import { ride as config, rideSpecs, type RideKind } from '../config/rides';
import type { Point } from '../interactions/throw';
import type { Charm } from '../particles/charms';
import type { Ball, Stack } from '../physics/playground';

export type Way = -1 | 0 | 1;
export interface Rider {
  stack: Stack;
  r: number;
  body: number;
  from: Point;
  /** Seconds since the jump began. */
  age: number;
}
export interface Ride {
  kind: RideKind;
  x: number;
  y: number;
  /** Position at the previous step, for smooth drawing between steps. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** A car and a bus keep facing this way, also in reverse. A sleigh turns in the air. */
  direction: 1 | -1;
  /** The direction, eased. */
  facing: number;
  phase: 'arrive' | 'board' | 'drive' | 'fall';
  /** Seconds in the current phase, and since it appeared. */
  phaseAge: number;
  age: number;
  /** Distance travelled, which turns the wheels and moves the legs. */
  travel: number;
  /** How far it has been driven or flown at all. */
  driven: number;
  /** Where it enters from, and where it comes to rest. */
  entry: Point;
  goal: number;
  /** The row of balls it was made from. */
  from: Ball[];
  riders: Rider[];
  /** 0 to 1, after the reindeer caught a kiss. */
  blush: number;
}
export interface Buried {
  x: number;
  r: number;
  stack: Stack;
  age: number;
}

/** Rows of neighbours that lie on the snow and carry nothing. */
export function findRow(loose: readonly Ball[]): Ball[] | undefined {
  const bases = new Set(loose.flatMap((b) => b.nest ?? []));
  const row = loose
    .filter(
      (b) =>
        b.grounded && (b.rest || Math.abs(b.vx) < config.rowPxPerS) && !b.nest && !bases.has(b),
    )
    .sort((a, b) => a.x - b.x);
  let run: Ball[] = [];
  let best: Ball[] = [];
  for (const b of row) {
    const last = run.at(-1);
    if (last && b.x - last.x > (last.r + b.r) * config.rowGap) run = [];
    run.push(b);
    if (run.length > best.length) best = [...run];
  }
  return best.length >= config.minBalls && best.length <= config.maxBalls ? best : undefined;
}

export function createRide(
  kind: RideKind,
  at: number,
  direction: 1 | -1,
  entry: Point,
  from: Ball[] = [],
): Ride {
  const limit = play.half - rideSpecs[kind].width / 2;
  const x = Math.max(-limit, Math.min(limit, at));
  const start = kind === 'sleigh' ? entry : { x, y: from.length ? 0 : -330 };
  return {
    kind,
    x: start.x,
    y: start.y,
    px: start.x,
    py: start.y,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    direction,
    facing: direction,
    // A row of balls turns into its car on the spot.
    phase: from.length ? 'board' : 'arrive',
    phaseAge: 0,
    age: 0,
    travel: 0,
    driven: 0,
    entry,
    goal: x,
    from: from.map((b) => ({ ...b })),
    riders: [],
    blush: 0,
  };
}

export function seatOf(ride: Ride, index: number): Point {
  const [along = 0, up = 0] = rideSpecs[ride.kind].seats[index] ?? [];
  const [c, s] = [Math.cos(ride.angle), Math.sin(ride.angle)];
  const x = along * ride.facing;
  return { x: ride.x + x * c - up * s, y: ride.y + x * s + up * c };
}

interface World {
  stacks: Stack[];
  surface: (x: number) => number;
  bankY: (x: number) => number;
  /** Visible left, right and top edges. */
  view: () => readonly [number, number, number];
  calm: boolean;
  throttle: { x: Way; y: Way };
  charm: (kind: Charm['kind'], at: Point, options?: { vx?: number; vy?: number }) => void;
}
const ease = (from: number, to: number, perS: number, dt: number) =>
  from + (to - from) * (1 - Math.exp(-perS * dt));

function enter(ride: Ride, phase: Ride['phase']) {
  ride.phase = phase;
  ride.phaseAge = 0;
}

/** Bring the snowmen in, then let the player drive. Returns true when it hits the snowbank. */
export function stepRide(ride: Ride, dt: number, world: World): boolean {
  const { surface, bankY, calm, throttle } = world;
  const spec = rideSpecs[ride.kind];
  ride.px = ride.x;
  ride.py = ride.y;
  ride.age += dt;
  ride.phaseAge += dt;
  ride.facing = ease(ride.facing, ride.direction, config.turnPerS, dt);
  for (const rider of ride.riders) rider.age += dt;

  // Both ends rest on the snow, which also tilts the ride over the drifts.
  const ground = (x: number) => (surface(x - 12) + surface(x) + surface(x + 12)) / 3;
  const back = ground(ride.x - spec.axle);
  const front = ground(ride.x + spec.axle);
  const floor = (back + front) / 2 + 2;
  const slope = Math.atan((front - back) / (2 * spec.axle));

  if (ride.phase === 'arrive') {
    const t = calm ? 1 : Math.min(1, ride.phaseAge / spec.arriveS);
    if (ride.kind === 'sleigh') {
      // One long glide down from the side.
      ride.x = ride.entry.x + (ride.goal - ride.entry.x) * (1 - (1 - t) ** 3);
      ride.y = ride.entry.y + (floor - ride.entry.y) * (1 - (1 - t) ** 2);
      ride.angle = slope * t + 0.25 * (1 - t);
      ride.travel += 420 * (1 - t * 0.7) * dt;
    } else {
      ride.y = floor - 330 * (1 - t * t);
      ride.angle = slope * t;
    }
    if (t >= 1) enter(ride, 'board');
    return false;
  }
  if (ride.phase === 'board') {
    ride.y = ride.age < dt * 2 ? floor : ease(ride.y, floor, 12, dt);
    ride.angle = ease(ride.angle, slope, 12, dt);
    board(ride, dt, world);
    return false;
  }
  if (ride.phase === 'drive') fetch(ride, dt, world);
  if (ride.kind === 'sleigh' && ride.phase === 'drive') return fly(ride, dt, world, floor, slope);
  ride.travel += ride.vx * ride.direction * dt;
  ride.driven += Math.abs(ride.vx) * dt;
  if (ride.phase === 'drive') {
    ride.y = ease(ride.y, floor, 12, dt);
    ride.angle = ease(ride.angle, slope, 12, dt);
    const way = throttle.x || -throttle.y * ride.direction;
    if (way) {
      // Braking is quicker than speeding up.
      const force = ride.vx * way < 0 ? 2.4 : 1;
      const next = ride.vx + way * config.accelPxPerS2 * force * dt;
      ride.vx = Math.max(-config.maxPxPerS, Math.min(config.maxPxPerS, next));
    } else {
      ride.vx *= Math.exp(-config.dragPerS * dt);
      if (Math.abs(ride.vx) < 3) ride.vx = 0;
    }
    ride.x += ride.vx * dt;
    if (Math.abs(ride.x) > play.half - 4) {
      enter(ride, 'fall');
      const side = Math.sign(ride.x);
      ride.vx = side * Math.max(170, Math.abs(ride.vx));
      ride.vy = -70;
      ride.spin = 0.7 * side;
    }
    return false;
  }
  ride.vy += play.gravity * 0.55 * dt;
  ride.x += ride.vx * dt;
  ride.y += ride.vy * dt;
  ride.spin += Math.sign(ride.vx) * 1.1 * dt;
  if (Math.abs(ride.angle) < 0.95) ride.angle += ride.spin * dt;
  return ride.y >= bankY(ride.x) - 4;
}

/** Run to the ride and jump into the next free seat. */
function approach(ride: Ride, s: Stack, dt: number, { stacks, calm }: World) {
  const body = s.parts[0];
  const head = s.parts.at(-1);
  if (!body || !head) return;
  s.walking = true;
  s.cheer = 1;
  s.stride += dt;
  s.hop = calm ? 0 : Math.abs(Math.sin(s.stride * 11 + s.phase)) * 11;
  const seat = seatOf(ride, ride.riders.length);
  const away = seat.x - body.x;
  if (Math.abs(away) > 46) {
    // Slow down a little before the jump.
    const pace = Math.min(1, 0.45 + Math.abs(away) / 160) * Math.min(1, 0.3 + s.stride * 2.2);
    body.x += Math.sign(away) * rideSpecs[ride.kind].runPxPerS * pace * dt;
    // Never off the stage, after a ride that hangs over its edge or in the sky.
    body.x = Math.max(-play.half + body.r, Math.min(play.half - body.r, body.x));
    s.look += (Math.sign(away) * 0.8 - s.look) * Math.min(1, dt * 9);
    return;
  }
  // A flying reindeer has to come down first.
  if (head.y - seat.y > config.jumpPx) return;
  stacks.splice(stacks.indexOf(s), 1);
  s.walking = s.called = false;
  ride.riders.push({
    stack: s,
    r: head.r,
    body: body.r,
    from: { x: head.x, y: head.y },
    age: 0,
  });
}

/** Snowmen the player clicked get in while the ride is out. */
function fetch(ride: Ride, dt: number, world: World) {
  for (const s of world.stacks.filter((s) => s.called && !s.fall)) {
    if (ride.riders.length < rideSpecs[ride.kind].seats.length) approach(ride, s, dt, world);
    else {
      // Every seat is taken.
      s.called = s.walking = false;
      s.hop = 0;
    }
  }
}

function board(ride: Ride, dt: number, world: World) {
  const { stacks, charm } = world;
  const spec = rideSpecs[ride.kind];
  const free = stacks.filter((s) => !s.fall);
  if (ride.phaseAge < config.boardAfterS) return;
  const guests = free
    .sort(
      (a, b) => Math.abs((a.parts[0]?.x ?? 0) - ride.x) - Math.abs((b.parts[0]?.x ?? 0) - ride.x),
    )
    .slice(0, spec.seats.length - ride.riders.length);
  guests.forEach((s, i) => {
    const body = s.parts[0];
    const head = s.parts.at(-1);
    if (!body || !head) return;
    if (ride.phaseAge < config.boardAfterS + i * config.boardGapS && !s.walking) return;
    if (ride.kind === 'sleigh' && s.kiss < config.kissS) {
      // First a kiss for the reindeer.
      const before = s.kiss;
      s.kiss = Math.max(0, s.kiss) + dt;
      const nose = { x: ride.x + ride.facing * 104, y: ride.y - 76 };
      if (before < config.heartAtS && s.kiss >= config.heartAtS)
        for (const k of [0, 1, 2])
          charm(
            'heart',
            { x: head.x, y: head.y - k * 5 },
            {
              vx: ((nose.x - head.x) / 1.1) * (1 - k * 0.14),
              vy: (nose.y - head.y) / 1.1 - 12 + k * 14,
            },
          );
      return;
    }
    approach(ride, s, dt, world);
  });
  const kissed = stacks.some((s) => s.kiss > config.heartAtS + 0.9) || ride.riders.length > 0;
  if (ride.kind === 'sleigh' && kissed) ride.blush = ease(ride.blush, 1, 4, dt);
  const seated = ride.riders.every((r) => r.age > config.jumpS);
  // It leaves empty when nobody is around, but waits for a lone snowman who is getting up.
  const waiting = guests.length > 0 || (!ride.riders.length && stacks.length > 0);
  if (!seated || waiting) return;
  enter(ride, 'drive');
  for (const s of stacks) {
    s.walking = false;
    s.hop = 0;
  }
}

/**
 * The sleigh hovers without a key and lands on the stage. Out of the window it loses its way and
 * tumbles back in. Returns true when it is flown into the lower snowbank.
 */
function fly(ride: Ride, dt: number, world: World, floor: number, slope: number): boolean {
  const { throttle, calm, bankY, charm } = world;
  const [left, right, top] = world.view();
  const drag = Math.exp(-config.flyDragPerS * dt);
  const push = (v: number, way: Way) =>
    Math.max(
      -config.flyMaxPxPerS,
      Math.min(config.flyMaxPxPerS, v * (way ? 1 : drag) + way * config.flyAccelPxPerS2 * dt),
    );
  ride.vx = push(ride.vx, throttle.x);
  ride.vy = push(ride.vy, throttle.y);
  if (throttle.x) ride.direction = throttle.x;
  const over = Math.abs(ride.x) < play.half + 40;
  ride.x += ride.vx * dt;
  ride.y += ride.vy * dt;
  const low = over && ride.py <= floor + 6 ? floor : Infinity;
  const resting = ride.y >= low - 1;
  if (resting) {
    ride.y = low;
    ride.vy = Math.min(0, ride.vy);
  }
  const bob = calm || resting ? 0 : Math.sin(ride.age * 2.6) * 7 * dt;
  ride.y += bob;
  const tilt = resting && over ? slope : (ride.vy / config.flyMaxPxPerS) * 0.32 * ride.direction;
  ride.angle = ease(ride.angle, tilt, 6, dt);
  const speed = Math.hypot(ride.vx, ride.vy);
  ride.travel += (speed + (resting ? 0 : 60)) * dt;
  ride.driven += speed * dt;
  ride.blush = ease(ride.blush, 0.55, 0.5, dt);
  if (
    !calm &&
    speed > 70 &&
    Math.floor(ride.travel / 16) !== Math.floor((ride.travel - speed * dt) / 16)
  )
    charm(
      'sparkle',
      { x: ride.x - ride.facing * 104, y: ride.y - 10 },
      { vx: -ride.vx * 0.1, vy: 22 },
    );
  const side = ride.x > right + config.outsidePx ? 1 : ride.x < left - config.outsidePx ? -1 : 0;
  if (side || ride.y < top - 20) {
    enter(ride, 'fall');
    ride.vx = side ? -side * config.tumblePxPerS : ride.vx * 0.4;
    ride.vy = 0;
    ride.spin = Math.sign(ride.vx || 1) * 0.7;
  }
  return ride.phase === 'drive' && ride.y >= bankY(ride.x) - 4;
}
