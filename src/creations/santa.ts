import { santa as config } from '../config/rides';
import type { Random } from '../core/random';
import type { Point } from '../interactions/throw';

export interface Gift extends Point {
  /** Position at the previous step, for smooth drawing between steps. */
  px: number;
  py: number;
  vx: number;
  vy: number;
  r: number;
  roll: number;
  spin: number;
  /** Picks its paper and ribbon. */
  look: number;
}
/** A piece of wrapping paper from a gift that burst. */
export interface Scrap extends Point {
  vx: number;
  vy: number;
  roll: number;
  spin: number;
  size: number;
  look: number;
  age: number;
}
export interface Santa extends Point {
  px: number;
  py: number;
  direction: 1 | -1;
  /** The direction, eased. */
  facing: number;
  travel: number;
  age: number;
  untilGift: number;
  /** The song is over, so he flies out of sight. */
  leaving: boolean;
}

interface World {
  /** Visible left, right and top edges. */
  view: () => readonly [number, number, number];
  calm: boolean;
  /** Whether something at this point stops a gift. */
  hits: (gift: Gift) => boolean;
  /** A gift has burst here. */
  onBurst: (gift: Gift) => void;
}

/** Santa crosses the sky there and back, and lets gifts fall over the stage. */
export function createSantaFlight(random: Random) {
  const gifts: Gift[] = [];
  const scraps: Scrap[] = [];
  let santa: Santa | undefined;

  function drop(from: Santa, calm: boolean) {
    const x = from.x - from.facing * config.sackPx;
    const y = from.y - 12;
    gifts.push({
      x,
      y,
      px: x,
      py: y,
      vx: from.direction * config.flyPxPerS * (0.1 + random() * 0.5),
      vy: -40 - random() * 40,
      r: config.giftR * (0.85 + random() * 0.35),
      roll: 0,
      spin: calm ? 0 : (random() - 0.5) * 5,
      look: Math.floor(random() * 4),
    });
  }
  function tear(gift: Gift, calm: boolean) {
    for (let i = 0; i < (calm ? 5 : 14); i++) {
      const angle = -Math.PI * random();
      const speed = (calm ? 40 : 90) + random() * 150;
      scraps.push({
        x: gift.x,
        y: gift.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        roll: random() * 6,
        spin: (random() - 0.5) * 16,
        size: 2.5 + random() * 3.5,
        look: gift.look + (i % 3 ? 0 : 0.5),
        age: 0,
      });
    }
  }
  return {
    gifts,
    scraps,
    get santa() {
      return santa;
    },
    /** Santa comes while this is on, and flies away afterwards. */
    invite(on: boolean, left: number) {
      if (santa) santa.leaving = !on;
      else if (on)
        santa = {
          x: left - config.outsidePx,
          y: -config.heightPx,
          px: left - config.outsidePx,
          py: -config.heightPx,
          direction: 1,
          facing: 1,
          travel: 0,
          age: 0,
          untilGift: 0.4,
          leaving: false,
        };
    },
    step(dt: number, { view, calm, hits, onBurst }: World) {
      const [left, right, top] = view();
      if (santa) {
        const s = santa;
        s.age += dt;
        s.px = s.x;
        s.py = s.y;
        const step = config.flyPxPerS * (s.leaving ? config.leaveGain : 1) * dt;
        s.x += s.direction * step;
        s.travel += step;
        s.facing += (s.direction - s.facing) * (1 - Math.exp(-config.turnPerS * dt));
        // High above the mounds, but always inside the window.
        const height = Math.max(top + config.headroomPx, -config.heightPx);
        s.y = height + (calm ? 0 : Math.sin(s.age * 1.7) * 9);
        if (s.age <= dt) s.py = s.y;
        if (s.x * s.direction > Math.max(right, -left) + config.outsidePx) {
          if (s.leaving) santa = undefined;
          else s.direction = s.direction > 0 ? -1 : 1;
        }
        s.untilGift -= dt;
        const at = s.x - s.facing * config.sackPx;
        if (!s.leaving && s.untilGift <= 0 && Math.abs(at) < config.dropWithinPx) {
          drop(s, calm);
          s.untilGift = config.giftEveryS * (0.7 + random() * 0.6);
        }
      }
      for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        if (!g) continue;
        g.px = g.x;
        g.py = g.y;
        g.vy = Math.min(config.fallPxPerS, g.vy + config.giftGravity * dt);
        g.vx *= Math.exp(-0.8 * dt);
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.roll += g.spin * dt;
        if (!hits(g)) continue;
        gifts.splice(i, 1);
        tear(g, calm);
        onBurst(g);
      }
      for (let i = scraps.length - 1; i >= 0; i--) {
        const s = scraps[i];
        if (!s) continue;
        s.age += dt;
        const drag = Math.exp(-2.2 * dt);
        s.vx *= drag;
        s.vy = s.vy * drag + 380 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.roll += s.spin * dt;
        if (s.age >= config.scrapS) scraps.splice(i, 1);
      }
    },
    clear() {
      santa = undefined;
      gifts.length = scraps.length = 0;
    },
  };
}
