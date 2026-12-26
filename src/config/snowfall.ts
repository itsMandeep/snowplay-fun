type Range = readonly [min: number, max: number];

export interface FlakeLayer {
  /** Part of all flakes. The shares of all layers add up to 1. */
  readonly share: number;
  readonly diameterPx: Range;
  readonly opacity: Range;
  /** Optional descent multiplier from the far to the near edge of this layer. */
  readonly fallScale?: Range;
  /** Fraction of the flake's radius used by its soft edge. Zero is crisp; higher is more out of focus. */
  readonly softness: number;
  /** Drawn in front of the stage and objects. */
  readonly inFront: boolean;
}

export interface SnowfallConfig {
  readonly reducedMotion: boolean;
  /** Flakes in each million square px of window. */
  flakesPerMegapixel: number;
  /** Fall speed grows with size: base + perPx × diameter. */
  fallBasePxPerS: number;
  fallPerDiameterPx: number;
  /** Maximum personal sway at the reference fall speed. */
  maxSwayPxPerS: number;
  swayPeriodS: Range;
  /** Limit of the shared wind for a flake that falls at `windReferencePxPerS`. */
  maxWindPxPerS: number;
  windReferencePxPerS: number;
  /** Time a landed flake rests on the bank at full brightness. */
  settleRestS: number;
  /** Time a landed flake then takes to fade into the bank. */
  settleFadeS: number;
  readonly layers: readonly FlakeLayer[];
}

const tinyPerMegapixel = 25 * 1.05;
const density = tinyPerMegapixel + 50 + 35 + 7.5 + 7.5;

export const snowfallConfig: Readonly<SnowfallConfig> = {
  reducedMotion: false,
  flakesPerMegapixel: density,
  // Scale both fall terms by 0.875 × 0.8 × 0.9 to preserve the speed ratios across depths.

  fallBasePxPerS: 22.05,
  fallPerDiameterPx: 8.505,
  maxSwayPxPerS: 16,
  swayPeriodS: [3.6, 8.5],
  maxWindPxPerS: 14,
  windReferencePxPerS: 80,
  settleRestS: 0.3,
  settleFadeS: 0.5,
  layers: [
    // The smallest specks hang in the air longer than the rest.
    {
      share: tinyPerMegapixel / density,
      diameterPx: [1, 1.5],
      fallScale: [0.11, 0.72],
      opacity: [0.32, 0.36],
      softness: 0,
      inFront: false,
    },
    {
      share: 50 / density,
      diameterPx: [1.5, 2.3],
      opacity: [0.36, 0.58],
      softness: 0,
      inFront: false,
    },
    {
      share: 35 / density,
      diameterPx: [2.3, 3.6],
      opacity: [0.58, 0.76],
      softness: 0.12,
      inFront: false,
    },
    {
      share: 7.5 / density,
      diameterPx: [3.6, 4.5],
      opacity: [0.76, 0.83],
      softness: 0.26,
      inFront: true,
    },
    {
      share: 7.5 / density,
      diameterPx: [4.5, 5.4],
      opacity: [0.83, 0.89],
      softness: 0.8,
      inFront: true,
    },
  ],
};

/** Fewer, slower flakes that fall straight down. */
export const reducedSnowfallConfig: Readonly<SnowfallConfig> = {
  ...snowfallConfig,
  reducedMotion: true,
  flakesPerMegapixel: 40,
  fallBasePxPerS: 6,
  fallPerDiameterPx: 2,
  maxSwayPxPerS: 0,
  maxWindPxPerS: 0,
};

/** Unrelated periods, so the wind never visibly repeats. The weights add up to 1. */
export const windWaves = [
  { periodS: 67, wavelengthPx: 5200, weight: 0.5 },
  { periodS: 41, wavelengthPx: -3700, weight: 0.3 },
  { periodS: 23, wavelengthPx: 2300, weight: 0.2 },
] as const;

/** Local air motion superimposed on the long wind waves. */
export const air = {
  wavelengthPx: 460,
  periodS: 19,
  speedPxPerS: 9,
  terminalSpeedVariation: 0.09,
  responseS: 0.08,
  responseSPerPx: 0.035,
} as const;

export const flakeLook = {
  tint: 0xe2eaf2,
  /** Power of two for mipmaps, with one clear pixel around the disc. */
  textureSizePx: 64,
} as const;
