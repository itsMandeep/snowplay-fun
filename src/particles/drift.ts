import { drift } from '../config/breeze';
import { bankHeights, curve, gathered } from '../config/stage';
import { createRandom } from '../core/random';
import type { Bounds } from './snowfall';

export type Bank = {
  left: number;
  bottom: number;
  width: number;
  height: number;
  /** Pixels melted from the top, at even steps from left to right. */
  melted: Float32Array;
  /** Changes whenever the melted snow does. */
  version: number;
  grains: {
    x: number;
    y: number;
    opacity: number;
    diameterPx: number;
    offset: number;
    delay: number;
    lift: number;
    travel: number;
  }[];
};

// A normalized silhouette shared by the drawing and the source of the powder.
export const profile = (u: number) => curve(bankHeights, u);

/** Height of the snow above the foot of the bank. `u` runs from 0 to 1. */
export function bankHeight({ height, melted }: Bank, u: number) {
  const at = Math.max(0, Math.min(1, u)) * (melted.length - 1);
  const i = Math.floor(at);
  const a = melted[i] ?? 0;
  return height * profile(u) - a - ((melted[i + 1] ?? a) - a) * (at - i);
}

/** World y of the bank's top edge at `x`, or undefined outside the visible bank. */
export function bankSurfaceY(bank: Bank, x: number): number | undefined {
  if (bank.width <= 0) return undefined;
  const u = (x - bank.left) / bank.width;
  if (u < 0 || u > 1) return undefined;
  return bank.bottom - bankHeight(bank, u);
}

export function createDrift(seed: number, calm: boolean, clear = false) {
  const random = createRandom(seed);
  const grains = Array.from({ length: drift.grainCount }, () => ({
    x: 0,
    y: 0,
    opacity: 0,
    diameterPx: 0,
    offset: 0,
    delay: 0,
    lift: 0,
    travel: 0,
  }));
  const melted = new Float32Array(drift.columns);
  /** Snow on its way out, which eases every dent in. */
  const melting = new Float32Array(drift.columns);
  const bank: Bank = { left: 0, bottom: 0, width: 0, height: 0, melted, version: 0, grains };
  let disturbed = false;
  let steps = 0;
  let limit = 0;
  let growth: number = clear ? 0 : drift.initialGrowth;
  let next: number = drift.firstGustS;
  let start = -Infinity;
  let crest: number = drift.crests[0];
  let direction = 1;
  let gust = 0;
  let crestHeight = profile(crest);
  const sourceX = () => bank.left + bank.width * crest;

  function place(timeS: number) {
    const phase = (timeS - start) / drift.gustDurationS;
    for (const grain of grains) {
      const t = (phase - grain.delay) / (1 - grain.delay);
      if (t <= 0 || t >= 1) {
        grain.opacity = 0;
        continue;
      }
      const u = crest + grain.offset / bank.width;
      grain.x = bank.left + u * bank.width + direction * grain.travel * t;
      grain.y = bank.bottom - bankHeight(bank, u) - grain.lift * 4 * t * (1 - t);
      grain.opacity = 0.84 * Math.sin(Math.PI * t) * (1 - t * t);
    }
  }

  /**
   * Melt a shallow, rounded dent under the hand. It sinks in over a moment instead of at once.
   * Returns the area it will remove.
   */
  function dig(x: number, y: number, travel: number, scooping = false) {
    const top = bankSurfaceY(bank, x);
    if (top === undefined) return 0;
    const spacing = bank.width / (melted.length - 1);
    const brush = scooping ? drift.scoopBrushPx : drift.brushPx;
    const floor = Math.max(drift.crustPx, bank.bottom - y - drift.digBelowPx);
    const strength =
      travel *
      (drift.meltPerPx + drift.meltPerDepth * Math.max(0, y - top)) *
      (scooping ? drift.scoopGain : 1);
    const first = Math.max(0, Math.ceil((x - brush - bank.left) / spacing));
    const last = Math.min(melted.length - 1, Math.floor((x + brush - bank.left) / spacing));
    let removed = 0;
    for (let i = first; i <= last; i++) {
      const t = (bank.left + i * spacing - x) / brush;
      const left =
        bank.height * profile(i / (melted.length - 1)) -
        (melted[i] ?? 0) -
        (melting[i] ?? 0) -
        floor;
      if (left <= 0) continue;
      // Approaches the depth of the hand gently, so the bottom stays round.
      const amount = left * (1 - Math.exp((-strength * (1 - t * t) ** 2) / left));
      melting[i] = (melting[i] ?? 0) + amount;
      removed += amount * spacing;
    }
    if (removed) disturbed = true;
    return removed;
  }
  /** New dents sink in, edges flow until they are round, and the melted snow slowly comes back. */
  function regrow(dt: number) {
    if (!disturbed) return;
    disturbed = false;
    const spacing = bank.width / (melted.length - 1);
    const share = 1 - Math.exp(-drift.meltRatePerS * dt);
    let moved = 0;
    let inflow = 0;
    let m = melted[0] ?? 0;
    for (let i = 0; i < melted.length; i++) {
      const next = melted[i + 1] ?? m;
      // Steep edges flow faster. The change is gradual, so it leaves no corners.
      const steep = Math.min(1, Math.abs(next - m) / spacing / drift.slope);
      const outflow =
        (next - m) * (drift.rounding + (drift.slumping - drift.rounding) * steep ** 2);
      const sinking = (melting[i] ?? 0) * share;
      melting[i] = (melting[i] ?? 0) - sinking;
      const back = drift.regrowthPxPerS * dt * Math.min(1, m / 15);
      const value = m + outflow - inflow + sinking - back;
      melted[i] = value < 0.05 && sinking < 0.001 ? 0 : value;
      if (melted[i]) disturbed = true;
      moved = Math.max(moved, Math.abs(value - m));
      inflow = outflow;
      m = next;
    }
    // Slow growth needs no redraw at every step.
    if (moved > 0.05 || ++steps % 6 === 0 || !disturbed) bank.version++;
  }

  return {
    bank,
    dig,
    setBounds(view: Bounds, timeS: number) {
      bank.left = view.left;
      bank.bottom = view.bottom;
      bank.width = view.right - view.left;
      limit = Math.min(
        drift.maxHeightPx,
        (view.bottom - view.top) * drift.heightFraction,
        bank.width * drift.maxWidthFraction,
      );
      bank.height = limit * growth;
      place(timeS);
    },
    step(
      timeS: number,
      stepS: number,
      wind: (time: number, x: number) => number,
      strength: number,
    ) {
      regrow(stepS);
      if (calm && !clear) return;
      growth = clear
        ? gathered(timeS) * drift.fullShare
        : 1 - (1 - drift.initialGrowth) * Math.exp(-timeS / drift.growthTimeS);
      bank.height = limit * growth;
      if (calm) return;
      if (timeS >= next) {
        next = timeS + drift.minIntervalS + random() * drift.intervalVariationS;
        if (strength > 0) {
          start = timeS;
          const [left, right] = drift.crests;
          const a = wind(timeS, bank.left + bank.width * left);
          const b = wind(timeS, bank.left + bank.width * right);
          // Prefer the upwind shoulder so the plume crosses the visible slope.
          crest = a > -b ? left : right;
          crestHeight = profile(crest);
          direction = Math.sign(crest === left ? a : b) || 1;
          for (const grain of grains) {
            grain.offset = (random() * 2 - 1) * drift.spreadPx;
            grain.delay = random() * 0.38;
            grain.diameterPx = drift.grainSizePx * (0.48 + random() * 0.52);
            grain.lift = drift.liftPx * growth * (0.35 + random() * 0.65);
            grain.travel = drift.travelPx * (0.5 + random() * 0.5);
          }
        }
      }
      const phase = Math.min(1, (timeS - start) / drift.gustDurationS);
      gust = phase < 1 ? direction * drift.gustSpeedPxPerS * Math.sin(Math.PI * phase) ** 2 : 0;
      if (phase < 1 || grains.some((g) => g.opacity > 0)) place(timeS);
    },
    gustAt(x: number, y: number) {
      if (!gust) return 0;
      const distanceSquared =
        (x - sourceX()) ** 2 + (y - bank.bottom + bank.height * crestHeight) ** 2;
      return gust * Math.max(0, 1 - distanceSquared / drift.gustRadiusPx ** 2) ** 2;
    },
  };
}
