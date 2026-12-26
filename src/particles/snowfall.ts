import { wake } from '../config/breeze';
import type { Sweep } from '../interactions/breeze';
import { createDrift, bankSurfaceY } from './drift';
import { carry } from './wake';
import { air, type FlakeLayer, type SnowfallConfig } from '../config/snowfall';
import { createRandom } from '../core/random';
import { createWind } from './wind';

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Air drag is independent of pointer impulses in vx and vy. */
  driftX: number;
  driftY: number;
  readonly fallFactor: number;
  previousX: number;
  previousY: number;
  readonly diameterPx: number;
  readonly opacity: number;
  readonly inFront: boolean;
  /** Index of the layer whose baked softness the flake draws with. */
  readonly layerIndex: number;
  /** -1 to 1: direction and strength of the flake's own sway. */
  readonly sway: number;
  readonly swayRadPerS: number;
  swayPhaseRad: number;
  /** Resting on the stage, not on the lower snowbank. */
  onStage: boolean;
  /** Seconds spent at rest on a dune, or -1 while falling. */
  settleS: number;
  /** Opacity multiplier, from 1 to 0 while a landed flake fades into the dune. */
  fade: number;
}

/** The snow on the stage, in world coordinates. */
export interface Landing {
  /** Height of the surface, or undefined beside the stage. */
  surface: (x: number) => number | undefined;
  add: (x: number, diameter: number) => void;
}

export type Snowfall = ReturnType<typeof createSnowfall>;

const contains = (area: Bounds, x: number, y: number) =>
  x >= area.left && x <= area.right && y >= area.top && y <= area.bottom;
const areaOf = (area: Bounds) => (area.right - area.left) * (area.bottom - area.top);

/** Falling flakes in world coordinates. They enter above the view and settle on the dunes. */
export function createSnowfall(
  config: Readonly<SnowfallConfig>,
  seed: number,
  /** Start with bare ground and the first flakes entering the view. */
  clear = false,
) {
  const random = createRandom(seed);
  const wind = createWind(random);
  const between = ([min, max]: readonly [number, number], at = random()) => min + (max - min) * at;
  const marginPx = Math.max(...config.layers.map((layer) => layer.diameterPx[1]));
  let flakes: Flake[] = [];
  let field: Bounds | undefined;
  let timeS = 0;
  let steps = 0;
  const drift = createDrift(seed, config.reducedMotion, clear);

  function pickLayer(): { layer: FlakeLayer; index: number } {
    let rest = random();
    for (const [index, layer] of config.layers.entries()) {
      rest -= layer.share;
      if (rest < 0) return { layer, index };
    }
    const index = config.layers.length - 1;
    const last = config.layers[index];
    if (!last) throw new Error('Snowfall needs at least one layer');
    return { layer: last, index };
  }

  function resetFlake(flake: Flake, x: number, y: number) {
    flake.x = x;
    flake.y = y;
    flake.vx = 0;
    flake.vy = 0;
    flake.previousX = x;
    flake.previousY = y;
    flake.driftX = flake.driftY = 0;
    flake.swayPhaseRad = random() * 2 * Math.PI;
    flake.settleS = -1;
    flake.onStage = false;
    flake.fade = 1;
  }

  function respawn(flake: Flake) {
    if (!field) return;
    // The field already reaches above the view, so the jump stays out of sight.
    resetFlake(flake, between([field.left, field.right]), field.top);
  }

  function settle(flake: Flake, surfaceY: number) {
    flake.y = surfaceY - flake.diameterPx / 2;
    flake.previousX = flake.x;
    flake.previousY = flake.y;
    flake.vx = 0;
    flake.vy = 0;
    flake.settleS = 0;
    flake.fade = 1;
  }

  function updateSettled(flake: Flake, stepS: number, stage: Landing | undefined) {
    const surfaceY = flake.onStage ? stage?.surface(flake.x) : bankSurfaceY(drift.bank, flake.x);
    if (surfaceY === undefined) {
      respawn(flake);
      return;
    }
    flake.previousX = flake.x;
    flake.previousY = flake.y;
    // Follow the bank while it grows, so a resting flake never sinks into it.
    flake.y = surfaceY - flake.diameterPx / 2;
    flake.settleS += stepS;
    const fadeT = (flake.settleS - config.settleRestS) / config.settleFadeS;
    if (fadeT >= 1) {
      if (flake.fade === 0) respawn(flake);
      else flake.fade = 0;
      return;
    }
    flake.fade = fadeT > 0 ? 1 - fadeT * fadeT * (3 - 2 * fadeT) : 1;
  }

  function spawnY(x: number, y: number, radius: number, top: number) {
    const surfaceY = bankSurfaceY(drift.bank, x);
    if (surfaceY === undefined) return y;
    return Math.max(top, Math.min(y, surfaceY - radius));
  }

  function createFlake(x: number, y: number, top: number): Flake {
    const { layer, index } = pickLayer();
    // Size and brightness share one depth, so a larger flake is always a brighter one.
    const depth = random();
    const diameterPx = between(layer.diameterPx, depth);
    const scale = layer.fallScale ? between(layer.fallScale, depth) : 1;
    const variation = config.reducedMotion ? 0 : (random() * 2 - 1) * air.terminalSpeedVariation;
    const atY = spawnY(x, y, diameterPx / 2, top);
    return {
      x,
      y: atY,
      vx: 0,
      vy: 0,
      driftX: 0,
      driftY: 0,
      fallFactor: scale * (1 + variation),
      previousX: x,
      previousY: atY,
      diameterPx,
      opacity: between(layer.opacity, depth),
      inFront: layer.inFront,
      layerIndex: index,
      sway: random() * 2 - 1,
      swayRadPerS: (2 * Math.PI) / between(config.swayPeriodS),
      swayPhaseRad: random() * 2 * Math.PI,
      settleS: -1,
      onStage: false,
      fade: 1,
    };
  }

  function advect(flake: Flake, stepS: number, fallPxPerS: number) {
    const projection = fallPxPerS / config.windReferencePxPerS;
    const breeze = wind(timeS, flake.x) * config.maxWindPxPerS;
    const sway =
      Math.sin(timeS * flake.swayRadPerS + flake.swayPhaseRad) * flake.sway * config.maxSwayPxPerS;

    // Paired horizontal and vertical currents circulate without gathering snow at their centres.
    const u = 2 * Math.PI * (flake.x / air.wavelengthPx - timeS / air.periodS);
    const v = 2 * Math.PI * (flake.y / air.wavelengthPx);
    const cross = air.speedPxPerS * Math.sin(u) * Math.cos(v);
    const lift = air.speedPxPerS * Math.cos(u) * Math.sin(v);
    const targetX = (breeze + cross + sway) * projection + drift.gustAt(flake.x, flake.y);
    const targetY = -lift * projection;

    // Integrate linear drag relative to terminal descent. Larger flakes turn more slowly.
    const responseS = air.responseS + air.responseSPerPx * flake.diameterPx;
    const gain = 1 - Math.exp(-stepS / responseS);
    flake.driftX += (targetX - flake.driftX) * gain;
    flake.driftY += (targetY - flake.driftY) * gain;
  }

  return {
    bank: drift.bank,
    dig: drift.dig,
    get flakes(): readonly Readonly<Flake>[] {
      return flakes;
    },
    /** Keeps the flakes already in view and fills only the newly uncovered area. */
    setBounds(view: Bounds) {
      drift.setBounds(view, timeS);
      const next = {
        left: view.left - marginPx,
        top: view.top - marginPx,
        right: view.right + marginPx,
        bottom: view.bottom + marginPx,
      };
      const old = field;
      field = next;
      let uncovered = areaOf(next);
      if (old) {
        const kept: Flake[] = [];
        for (const flake of flakes) {
          const waiting =
            clear && flake.y < next.top && flake.x >= next.left && flake.x <= next.right;
          if (!waiting && !contains(next, flake.x, flake.y)) continue;
          if (flake.onStage) resetFlake(flake, flake.x, next.top);
          const surfaceY = bankSurfaceY(drift.bank, flake.x);
          if (surfaceY === undefined) {
            if (flake.settleS >= 0) resetFlake(flake, flake.x, next.top);
            kept.push(flake);
            continue;
          }
          const restY = surfaceY - flake.diameterPx / 2;
          if (flake.settleS >= 0 || flake.y >= restY) {
            flake.y = restY;
            flake.previousX = flake.x;
            flake.previousY = restY;
            if (flake.settleS < 0) {
              flake.vx = 0;
              flake.vy = 0;
              flake.settleS = 0;
              flake.fade = 1;
            }
          }
          kept.push(flake);
        }
        flakes = kept;
        const width = Math.min(old.right, next.right) - Math.max(old.left, next.left);
        const height = Math.min(old.bottom, next.bottom) - Math.max(old.top, next.top);
        uncovered -= Math.max(0, width) * Math.max(0, height);
      }
      // Random rounding keeps the density right through many small resizes.
      const count = Math.floor((uncovered / 1e6) * config.flakesPerMegapixel + random());
      for (let added = 0; added < count;) {
        const x = between([next.left, next.right]);
        const y = between([next.top, next.bottom]);
        if (old && contains(old, x, y)) continue;
        const flake = createFlake(x, y, next.top);
        if (clear && !old) {
          // Only the top third holds snow at first. The rest follows from above.
          flake.y = flake.previousY = y - 0.65 * (next.bottom - next.top);
        }
        flakes.push(flake);
        added++;
      }
    },
    step(stepS: number, path: readonly Sweep[] = [], stage?: Landing) {
      if (!field) return;
      timeS = ++steps * stepS;
      drift.step(timeS, stepS, wind, config.maxWindPxPerS);
      const decay = Math.exp(-stepS / wake.decayS);
      const width = field.right - field.left;
      for (const flake of flakes) {
        const radius = flake.diameterPx / 2;
        if (flake.settleS >= 0) {
          updateSettled(flake, stepS, stage);
          continue;
        }
        const fallPxPerS =
          (config.fallBasePxPerS + config.fallPerDiameterPx * flake.diameterPx) * flake.fallFactor;
        flake.previousX = flake.x;
        flake.previousY = flake.y;
        if (!config.reducedMotion) {
          advect(flake, stepS, fallPxPerS);
          carry(flake, path, decay);
        }
        flake.x += (flake.driftX + flake.vx) * stepS;
        flake.y += (fallPxPerS + flake.driftY + flake.vy) * stepS;

        const top = stage?.surface(flake.x);
        if (top !== undefined && flake.previousY + radius <= top + 3 && flake.y + radius >= top) {
          stage?.add(flake.x, flake.diameterPx);
          settle(flake, top);
          flake.onStage = true;
          continue;
        }
        const surfaceY = bankSurfaceY(drift.bank, flake.x);
        if (surfaceY !== undefined && flake.y + radius >= surfaceY) {
          settle(flake, surfaceY);
          continue;
        }
        if (flake.y > field.bottom) {
          respawn(flake);
        } else if (flake.x < field.left || flake.x > field.right) {
          flake.vx = flake.vy = 0;
          flake.x += flake.x < field.left ? width : -width;
          flake.previousX = flake.x;
        }
      }
    },
  };
}
