import { play as p } from '../config/play';
export type Point = { x: number; y: number };
export type Sample = Point & { ms: number };

// Work backwards from the last real movement, ignoring pointer-up jitter.
// Use a short stroke for direction and retain momentum through a slowing hand.
export function velocity(path: readonly Sample[], ms: number) {
  const zero = { vx: 0, vy: 0 };
  const last = path.at(-1);
  if (!last) return zero;
  let end = last;
  let i = path.length - 2;
  for (; i >= 0; i--) {
    const sample = path[i];
    if (!sample || Math.hypot(sample.x - last.x, sample.y - last.y) > p.jitterPx) break;
    end = sample;
  }
  const age = ms - end.ms;
  if (age >= p.pauseMs || i < 0) return zero;

  let tip = end;
  let vx = 0;
  let vy = 0;
  let peak = 0;
  for (; i >= 0; i--) {
    const sample = path[i];
    if (!sample || (tip.ms - sample.ms > p.velocityMs && peak > 0)) break;
    const elapsed = tip.ms - sample.ms;
    const previous = path[i - 1];
    if (elapsed < p.strokeMs && previous && end.ms - previous.ms <= p.velocityMs) continue;
    const dx = tip.x - sample.x;
    const dy = tip.y - sample.y;
    const seconds = Math.max(16, Math.min(p.velocityMs, elapsed)) / 1000;
    const speed = Math.hypot(dx, dy) / seconds;
    // A change of direction starts a new throw. Ignore the earlier wind-up.
    if (peak >= p.minFlickSpeed && dx * vx + dy * vy <= 0) break;
    const strength = speed * Math.exp((tip.ms - end.ms) / p.velocityMs);
    if (strength > peak) {
      peak = strength;
      vx = dx / seconds;
      vy = dy / seconds;
    }
    if (end.ms - sample.ms >= p.velocityMs) break;
    tip = sample;
  }
  if (!peak) return zero;
  const fade = Math.min(1, (p.pauseMs - age) / p.fadeMs);
  const scale = (Math.min(peak * p.throwGain, p.maxSpeed) * fade) / Math.hypot(vx, vy);
  return { vx: vx * scale, vy: vy * scale };
}

export function launch(path: readonly Sample[], ms: number) {
  const motion = velocity(path, ms);
  const speed = Math.hypot(motion.vx, motion.vy);
  // Keep quick throws in reach on the short ledge without clipping their direction.
  const gain = speed > p.softLimit ? Math.sqrt(p.softLimit / speed) : 1;
  const vx = motion.vx * gain;
  const vy = motion.vy * gain;
  // Give a level sweep an arc, fading the assist for aimed up/down throws.
  const lateral = Math.abs(vx);
  if (lateral < p.minFlickSpeed) return { vx, vy };
  const level = Math.max(0, 1 - Math.abs(vy) / (lateral * 0.6));
  const lift = Math.min(p.liftSpeed, lateral * p.liftFraction) * level;
  return { vx, vy: vy - lift };
}
