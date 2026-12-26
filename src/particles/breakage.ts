import { play as p } from '../config/play';
import type { Random } from '../core/random';
import type { Point } from '../interactions/throw';
import type { Ball } from '../physics/playground';

export type Fragment = Point & {
  r: number;
  vx: number;
  vy: number;
  roll: number;
  spin: number;
  fine: boolean;
  age: number;
  depth: number;
  area: number;
};

// Clusters split around several fracture points. Fine grains lose momentum to air
// more quickly than the denser pieces that carry most of the packed snow.
export function fracture(bits: Fragment[], b: Ball, random: Random, calm: boolean) {
  const start = bits.length;
  let weight = 0;
  const groups = calm ? 3 : Math.round(6 + b.r * 0.19);
  for (let j = 0; j < groups; j++) {
    const angle = ((j + random()) / groups) * Math.PI * 2;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    const radius = b.r * Math.sqrt(random()) * 0.8;
    const x = b.x + dx * radius,
      y = b.y + dy * radius;
    const spread = calm ? 22 : 62 + random() * 120;
    const drift = (calm ? 0 : b.vx * 0.22) + dx * spread * 1.35;
    const lift = dy * spread * 0.62 - Math.min(105, Math.max(0, b.vy) * 0.14) - 35;
    const depth = 0.6 + random() * 0.65;
    for (let k = 0; k < (calm ? 3 : 9) && bits.length < p.maxBits; k++) {
      const fine = k > 1;
      const r = fine ? 0.38 + random() * 0.87 : Math.max(1.1, b.r * (0.047 + random() * 0.087));
      const jitter = calm ? 10 : fine ? 105 : 36;
      const area = r * r;
      weight += area;
      bits.push({
        x: x + (random() - 0.5) * radius * 0.6,
        y: y + (random() - 0.5) * radius * 0.6,
        vx: (drift + (random() - 0.5) * jitter) * depth,
        vy: calm ? -25 : lift - random() * jitter,
        r,
        area,
        depth,
        fine,
        age: 0,
        roll: angle,
        spin: (random() - 0.5) * 14,
      });
    }
  }
  const packedArea = Math.PI * b.r ** 2 * p.packing * p.returnFraction;
  for (let i = start; i < bits.length; i++) {
    const bit = bits[i];
    if (bit) bit.area = (packedArea * bit.area) / weight;
  }
}
export function driftFragment(bit: Fragment, dt: number) {
  const drag = Math.exp(-(bit.fine ? 5.6 : 1.15) * dt);
  bit.vx *= drag;
  bit.vy = bit.vy * drag + p.gravity * dt * (bit.fine ? 0.46 : 1);
  bit.x += bit.vx * dt;
  bit.y += bit.vy * dt;
  bit.roll += bit.spin * dt;
  bit.age += dt;
}
