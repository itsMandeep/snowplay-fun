import { expect, test } from 'vitest';
import { createViewport } from '../../src/rendering/viewport';

test('centres the origin inside asymmetric safe areas', () => {
  const view = createViewport(390, 844, { left: 0, right: 10, top: 48, bottom: 32 });
  expect(view.worldToScreen({ x: 0, y: 0 })).toEqual({ x: 190, y: 430 });
});

test('resizing and zooming preserve world coordinates', () => {
  const point = { x: -32, y: 17 };
  for (const scale of [0.5, 1, 2]) {
    const view = createViewport(1440, 900, { left: 0, right: 0, top: 0, bottom: 0 }, scale);
    const screen = view.worldToScreen(point);
    expect(screen).toEqual({ x: 720 - 32 * scale, y: 450 + 17 * scale });
    expect(view.screenToWorld(screen)).toEqual(point);
  }
});

test('maps client coordinates through the displayed canvas and safe area after resize', () => {
  const insets = { left: 0, right: 10, top: 48, bottom: 32 };
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ] as const) {
    const view = createViewport(width, height, insets, 2);
    const rect = { left: 40, top: 20, width: width / 2, height: height / 2 };
    const centre = { x: 40 + width / 4, y: 20 + height / 4 };
    expect(view.clientToWorld(centre, rect)).toEqual({ x: 2.5, y: -4 });
  }
});
