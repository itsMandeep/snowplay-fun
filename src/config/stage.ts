type RGB = readonly [number, number, number];

export interface SnowPalette {
  readonly lit: RGB;
  readonly shade: RGB;
}
// Flat warm white with cool grey-lilac grain.
export const paleSnow: SnowPalette = { lit: [229, 229, 226], shade: [215, 215, 220] };
export const nightSnow: SnowPalette = { lit: [104, 115, 145], shade: [89, 99, 128] };

export const colors = {
  accent: '#e47349',
  accentDark: '#c45a34',
  eye: '#2a2a2c',
  arm: '#3b3533',
  /** Arms in the air stand out against the night. */
  armUp: '#a37e60',
  joint: '#cdccd8',
  door: '#202127',
  glass: '#8fa7b9',
  lamp: '#ffcf7a',
} as const;

/** Depth of the untouched snow on the stage, at even steps from the left edge to the right one. */
export const moundDepths = [
  23, 43, 51, 55, 57, 58, 58, 58, 58, 60, 64, 68, 66, 52, 32, 13, 10, 12, 26, 52, 67, 74, 80, 85,
  88, 90, 90, 89, 87, 81, 72, 61, 48, 24,
] as const;

/** Height of the lower snowbanks, as a share of their full height, from left to right. */
export const bankHeights = [
  0.82, 0.84, 0.82, 0.76, 0.65, 0.52, 0.41, 0.35, 0.34, 0.38, 0.41, 0.435, 0.43, 0.375, 0.35, 0.335,
  0.3, 0.27, 0.28, 0.27, 0.27, 0.28, 0.3, 0.345, 0.37, 0.24, 0.31, 0.58, 0.71, 0.7, 0.695, 0.81,
  0.91, 0.99, 1,
] as const;

/** A visit starts without snow on the ground. This long after, two thirds of it have gathered. */
export const openingS = 170;
/** Share of the snow that has gathered: slow at first, while the first flakes still fall. */
export const gathered = (timeS: number) => 1 - Math.exp(-((timeS / openingS) ** 1.5));

/** Smooth curve through evenly spaced values. `u` runs from 0 to 1. */
export function curve(values: readonly number[], u: number) {
  const at = Math.max(0, Math.min(1, u)) * (values.length - 1);
  const i = Math.min(values.length - 2, Math.floor(at));
  const t = at - i;
  const value = (k: number) => values[Math.max(0, Math.min(values.length - 1, k))] ?? 0;
  const [a, b, c, d] = [value(i - 1), value(i), value(i + 1), value(i + 2)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
