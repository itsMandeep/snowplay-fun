import { life } from '../config/play';
import type { Random } from '../core/random';

export interface Wisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
}

/** A few loose grains that the wind keeps lifting off the highest crest. */
export function createWisps(random: Random) {
  const wisps: Wisp[] = [];
  let wait = 0;
  return {
    wisps,
    step(dt: number, columns: readonly { x: number; depth: number }[], calm: boolean) {
      for (let i = wisps.length - 1; i >= 0; i--) {
        const w = wisps[i];
        if (!w) continue;
        w.age += dt;
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.vy += 16 * dt;
        if (w.age >= life.wispLifeS) wisps.splice(i, 1);
      }
      wait -= dt;
      if (calm || wait > 0 || wisps.length >= life.maxWisps) return;
      wait = life.wispEveryS * (0.4 + random() * 1.8);
      let crest = columns[0];
      for (const c of columns) if (crest && c.depth > crest.depth) crest = c;
      if (!crest || crest.depth < 40) return;
      const x = crest.x + (random() - 0.35) * 34;
      const near = columns.find((c) => c.x >= x) ?? crest;
      wisps.push({
        x,
        y: -near.depth - 1,
        vx: 9 + random() * 26,
        vy: -6 - random() * 12,
        r: 0.6 + random() * 0.7,
        age: 0,
      });
    },
    clear() {
      wisps.length = 0;
    },
  };
}
