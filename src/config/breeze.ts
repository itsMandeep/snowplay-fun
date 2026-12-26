export const wake = {
  radiusPx: 145,
  impulsePerPx: 0.45,
  maxSpeedPxPerS: 72,
  decayS: 0.5,
  maxSegments: 32,
} as const;

export const drift = {
  heightFraction: 0.252,
  maxHeightPx: 230,
  maxWidthFraction: 0.3,
  /** Height of a full bank as a share of its first height. */
  fullShare: 1.08,
  initialGrowth: 0.94,
  growthTimeS: 55,
  crests: [0.03, 0.96],
  firstGustS: 2,
  minIntervalS: 4,
  intervalVariationS: 5,
  gustDurationS: 1.35,
  gustSpeedPxPerS: 24,
  gustRadiusPx: 240,
  grainCount: 10,
  spreadPx: 18,
  liftPx: 14,
  travelPx: 66,
  grainSizePx: 2.6,
  /** How the hand melts the lower snowbank, and how it grows back. */
  columns: 481,
  brushPx: 25,
  scoopBrushPx: 32,
  /** Depth melted per pixel of travel, and more for each pixel that the hand is below the top. */
  meltPerPx: 0.85,
  meltPerDepth: 0.014,
  scoopGain: 2.2,
  meltRatePerS: 9,
  digBelowPx: 6,
  crustPx: 7,
  regrowthPxPerS: 1.2,
  slope: 1.8,
  rounding: 0.06,
  slumping: 0.18, // above about 0.2 steep edges turn jagged
} as const;
