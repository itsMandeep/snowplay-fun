import { wake } from '../config/breeze';
import type { Sweep } from '../interactions/breeze';

interface MovingPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Distance to the swept segment, so even a fast pass between two events reaches flakes. */
export function carry(point: MovingPoint, path: readonly Sweep[], decay: number) {
  point.vx *= decay;
  point.vy *= decay;
  for (const { from, to } of path) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const lengthSquared = dx * dx + dy * dy;
    if (!lengthSquared) continue;
    const x = point.x - from.x;
    const y = point.y - from.y;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / lengthSquared));
    const d2 = (x - t * dx) ** 2 + (y - t * dy) ** 2;
    const reach = 1 - d2 / wake.radiusPx ** 2;
    if (reach <= 0) continue;
    const gain = wake.impulsePerPx * reach ** 2;
    point.vx += dx * gain;
    point.vy += dy * gain;
  }
  if (!path.length) return;
  const speed = Math.hypot(point.vx, point.vy);
  if (speed > wake.maxSpeedPxPerS) {
    point.vx *= wake.maxSpeedPxPerS / speed;
    point.vy *= wake.maxSpeedPxPerS / speed;
  }
}
