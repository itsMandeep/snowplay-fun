import { Sprite, Texture } from 'pixi.js';
import { environment, type Palette } from '../config/environment';

function light(x: number, y: number, field: { x: number; y: number; rx: number; ry: number }) {
  return Math.exp(-(((x - field.x) / field.rx) ** 2 + ((y - field.y) / field.ry) ** 2));
}

// Bake once. Only the broad light fields scale with the viewport.
export function createAtmosphere(palette: Palette): Sprite {
  const size = environment.textureSizePx;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Cannot prepare the sky texture');
  const pixels = context.createImageData(size, size);
  const channels = [0, 1, 2] as const;
  let offset = 0;
  let seed = 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const haze = light(x / size, y / size, environment.haze);
      const warm = light(x / size, y / size, environment.warmth);
      // A repeatable, achromatic dither keeps the dark gradients smooth.
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 2 ** 32 - 0.5) * environment.ditherLevels;
      for (const channel of channels) {
        pixels.data[offset++] =
          palette.sky[channel] +
          palette.haze[channel] * haze +
          palette.warmth[channel] * warm +
          noise;
      }
      pixels.data[offset++] = 255;
    }
  }
  context.putImageData(pixels, 0, 0);
  return new Sprite(Texture.from(canvas, true));
}
