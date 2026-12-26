import type { Random } from '../core/random';

export interface Charm {
  kind: 'heart' | 'note' | 'sparkle';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  life: number;
  phase: number;
}

/** Small hearts, notes and sparkles that float away and fade. */
export function createCharms(random: Random) {
  const charms: Charm[] = [];
  return {
    charms,
    add: (
      kind: Charm['kind'],
      at: { x: number; y: number },
      { vx = 0, vy = -30, size = 9, life = 1.6 } = {},
    ) => {
      if (charms.length >= 80) return;
      charms.push({ kind, ...at, vx, vy, size, life, age: 0, phase: random() * 6 });
    },
    step(dt: number) {
      for (let i = charms.length - 1; i >= 0; i--) {
        const c = charms[i];
        if (!c) continue;
        c.age += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        if (c.age >= c.life) charms.splice(i, 1);
      }
    },
  };
}
