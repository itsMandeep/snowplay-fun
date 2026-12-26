import { play as p } from '../config/play';
import type { Ball } from './playground';
import type { createField } from '../snow/field';

// Resolve packed rows together. A ball supported by snow can compress against its
// neighbours without being lifted and dropped again by each pair in turn.
export function settleRow(loose: Ball[], field: ReturnType<typeof createField>) {
  if (loose.length < 2) return;
  const row = loose.filter((b) => b.grounded).sort((a, b) => a.x - b.x);
  if (row.length < 2) return;
  const touching = new Set<Ball>();
  for (let pass = 0; pass < 5; pass++) {
    for (let j = 1; j < row.length; j++) {
      const i = pass % 2 ? row.length - j : j;
      const a = row[i - 1],
        b = row[i];
      if (!a || !b) continue;
      const span = (a.r + b.r) * (1 - p.contactSlop);
      const gap = Math.sqrt(Math.max(0, span ** 2 - (a.y - b.y) ** 2));
      const compression = gap - (b.x - a.x);
      if (compression < -0.1) continue;
      touching.add(a);
      touching.add(b);
      const share = b.r ** 2 / (a.r ** 2 + b.r ** 2);
      const shift = Math.max(0, compression) * 0.85;
      a.x -= shift * share;
      b.x += shift * (1 - share);
      const closing = Math.max(0, a.vx - b.vx);
      a.vx -= closing * share;
      b.vx += closing * (1 - share);
    }
  }
  for (const b of touching) {
    if (Math.abs(b.x) > p.half) continue;
    b.y = field.support(b.x, b.r);
    if (Math.abs(b.vx) < p.restSpeed) {
      b.rest = true;
      b.vx = b.vy = 0;
    } else {
      b.rest = false;
      b.vy = b.vx * field.slope(b.x, b.r);
    }
  }
}
