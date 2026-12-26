type RGB = readonly [number, number, number];

export interface Palette {
  readonly sky: RGB;
  readonly haze: RGB;
  readonly warmth: RGB;
}

// sRGB channel values. Haze and warmth are additive light contributions.
export const studies = {
  daylight: { sky: [133, 163, 181], haze: [48, 39, 30], warmth: [13, 7, 3] },
  neutral: { sky: [16, 16, 18], haze: [9, 9, 10], warmth: [0, 0, 0] },
  blue: { sky: [7, 11, 20], haze: [14, 23, 34], warmth: [0, 0, 0] },
  dusk: { sky: [12, 14, 26], haze: [22, 24, 34], warmth: [35, 16, 4] },
} as const satisfies Record<string, Palette>;

export const environment = {
  maxResolution: 2,
  textureSizePx: 1024,
  // Centres and radii in fractions of the screen.
  haze: { x: 0.46, y: 0.68, rx: 0.67, ry: 0.54 },
  warmth: { x: 0.64, y: 0.61, rx: 0.31, ry: 0.23 },
  ditherLevels: 2,
} as const;
