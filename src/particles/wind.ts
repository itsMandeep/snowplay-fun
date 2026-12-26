import { windWaves } from '../config/snowfall';
import type { Random } from '../core/random';

/** A slow sideways wind shared by everything in the air. Values stay between -1 and 1. */
export function createWind(random: Random) {
  const waves = windWaves.map((wave) => ({
    radPerS: (2 * Math.PI) / wave.periodS,
    radPerPx: (2 * Math.PI) / wave.wavelengthPx,
    weight: wave.weight,
    phaseRad: random() * 2 * Math.PI,
  }));
  return (timeS: number, xPx: number): number => {
    let sum = 0;
    for (const wave of waves) {
      sum += wave.weight * Math.sin(timeS * wave.radPerS + xPx * wave.radPerPx + wave.phaseRad);
    }
    return sum;
  };
}
