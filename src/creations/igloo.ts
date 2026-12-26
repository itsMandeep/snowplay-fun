import { igloo as config, play } from '../config/play';
import type { Point } from '../interactions/throw';
import type { Ball } from '../physics/playground';

export interface Igloo {
  x: number;
  age: number;
  hits: number;
  /** Seconds since the doorway was opened, or -1 while it is closed. */
  door: number;
  /** Shiver after a hit, in seconds left. */
  shake: number;
  from: Ball[];
}

export const touches = (a: Ball, b: Ball) => Math.hypot(a.x - b.x, a.y - b.y) < (a.r + b.r) * 1.12;

/** Balls that hold each other up: every raised ball, what it lies on, and their touching neighbours. */
export function findPile(loose: readonly Ball[]): Ball[] | undefined {
  const still = loose.filter((b) => b.rest);
  const seen = new Set<Ball>();
  for (const start of still) {
    if (!start.nest || seen.has(start)) continue;
    const pile = [start];
    seen.add(start);
    for (const b of pile) {
      for (const other of still) {
        if (seen.has(other) || !touches(b, other)) continue;
        seen.add(other);
        pile.push(other);
      }
    }
    if (pile.length >= config.minBalls && pile.filter((b) => b.nest).length >= config.minRaised)
      return pile;
  }
  return undefined;
}

export function createIgloo(pile: Ball[]): Igloo {
  const middle = pile.reduce((sum, b) => sum + b.x, 0) / pile.length;
  const limit = play.half - config.width / 2 - 4;
  return {
    x: Math.max(-limit, Math.min(limit, middle)),
    age: 0,
    hits: 0,
    door: -1,
    shake: 0,
    from: pile.map((b) => ({ ...b })),
  };
}

/** How deep a circle lies in the dome, with the way out. */
export function domeContact(dome: Igloo, at: Point, r: number) {
  const a = config.width / 2 + r;
  const b = config.height + r;
  const dx = (at.x - dome.x) / a;
  const dy = Math.min(0, at.y) / b;
  const inside = Math.hypot(dx, dy);
  if (inside >= 1 || at.y > r) return undefined;
  const length = Math.hypot(dx / a, dy / b) || 1;
  const push = inside > 0.01 ? 1 / inside : 1;
  return {
    nx: inside > 0.01 ? dx / a / length : 0,
    ny: inside > 0.01 ? dy / b / length : -1,
    x: dome.x + (at.x - dome.x) * push,
    y: inside > 0.01 ? at.y * push : -b,
  };
}
