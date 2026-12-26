import { play } from '../config/play';
import { tree as config } from '../config/rides';
import type { Point } from '../interactions/throw';
import type { Ball, Stack } from '../physics/playground';
import { touches } from './igloo';

export interface Tree {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  held: boolean;
  /** Where in the tree the hand took hold. */
  grip: Point;
  /** Leans against the movement of the hand. */
  lean: number;
  age: number;
  rest: boolean;
  /** Flattening after a landing, from 0. */
  squash: number;
  /** The pile of balls it was made from. */
  from: Ball[];
}

/** Three balls in a row, two on them and one on top, with no other ball against them. */
export function findTree(loose: readonly Ball[]): Ball[] | undefined {
  for (const top of loose) {
    if (!top.rest || !top.nest) continue;
    const [a, b] = top.nest;
    if (!a.nest || !b.nest) continue;
    const base = new Set([...a.nest, ...b.nest]);
    if (base.size !== 3 || [...base].some((q) => q.nest || !q.rest)) continue;
    const pile = [...base, a, b, top];
    if (loose.some((o) => !pile.includes(o) && pile.some((q) => touches(o, q)))) continue;
    return pile;
  }
  return undefined;
}

/** It falls from the sky, or grows on the spot from a pile of balls. */
export const createTree = (x: number, from: Ball[] = []): Tree => ({
  from,
  x,
  y: from.length ? 0 : -340,
  px: x,
  py: from.length ? 0 : -340,
  vx: 0,
  vy: 0,
  held: false,
  grip: { x: 0, y: 0 },
  lean: 0,
  age: 0,
  rest: from.length > 0,
  squash: 0,
});

/** A triangle with a little room around it. */
export function inTree(tree: Tree, at: Point) {
  const up = (tree.y - at.y) / config.height;
  return up > -0.04 && up < 1.12 && Math.abs(at.x - tree.x) < config.halfWidth * (1.12 - up) + 8;
}

/** Returns false when the tree has fallen off the stage and is gone. */
export function stepTree(
  tree: Tree,
  dt: number,
  hand: Point | undefined,
  surface: (x: number) => number,
  bankY: (x: number) => number,
) {
  tree.age += dt;
  tree.px = tree.x;
  tree.py = tree.y;
  tree.squash *= Math.exp(-dt * 10);
  const onStage = Math.abs(tree.x) <= play.half - 12;
  const ground = onStage ? surface(tree.x) + 3 : Infinity;
  if (tree.held && hand) {
    const share = 1 - Math.exp(-play.followPerS * dt);
    tree.x += (hand.x + tree.grip.x - tree.x) * share;
    tree.y = Math.min(ground, tree.y + (hand.y + tree.grip.y - tree.y) * share);
    tree.vx = (tree.x - tree.px) / dt;
    tree.lean += (Math.max(-0.35, Math.min(0.35, -tree.vx / 1400)) - tree.lean) * dt * 9;
    tree.rest = false;
    return true;
  }
  tree.lean *= Math.exp(-dt * 7);
  if (tree.rest) {
    tree.y = ground;
    return true;
  }
  tree.vy += play.gravity * dt;
  tree.x += tree.vx * dt;
  tree.y += tree.vy * dt;
  tree.vx *= Math.exp(-dt * 2);
  if (tree.y >= ground && tree.py <= 8) {
    tree.squash = Math.min(0.16, tree.vy * 0.00022);
    tree.y = ground;
    tree.vx = tree.vy = 0;
    tree.rest = true;
  }
  return tree.y < bankY(tree.x) + 20;
}

/** A place beside the tree for every snowman. Each stays on its own side while there is room. */
export function placesAround(tree: Tree, stacks: readonly Stack[]) {
  const places = new Map<Stack, number>();
  const x = (s: Stack) => s.parts[0]?.x ?? 0;
  const count = { '-1': 0, '1': 0 };
  for (const s of [...stacks].sort((a, b) => Math.abs(x(a) - tree.x) - Math.abs(x(b) - tree.x))) {
    const at = (side: 1 | -1) => tree.x + side * (config.nearPx + count[`${side}`] * config.gapPx);
    let side: 1 | -1 = x(s) < tree.x ? -1 : 1;
    if (Math.abs(at(side)) > play.half - 24) side = side === 1 ? -1 : 1;
    if (Math.abs(at(side)) > play.half - 24) continue;
    places.set(s, at(side));
    count[`${side}`]++;
  }
  return places;
}
