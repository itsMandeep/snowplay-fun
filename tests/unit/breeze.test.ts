import { expect, test } from 'vitest';
import { drift, wake } from '../../src/config/breeze';
import { reducedSnowfallConfig, snowfallConfig } from '../../src/config/snowfall';
import { bankSurfaceY } from '../../src/particles/drift';
import { createSnowfall } from '../../src/particles/snowfall';
import { createField } from '../../src/snow/field';
import { carry } from '../../src/particles/wake';

const view = { left: 0, top: 0, right: 1280, bottom: 800 };
const sweep = { from: { x: 0, y: 400 }, to: { x: 1280, y: 400 } };
const step = 1 / 60;

test('a fast pass reaches the middle of its path, fades with distance and stays bounded', () => {
  const speeds = [0, 0.5, 1, 2].map((distance) => {
    const point = { x: 640, y: 400 + distance * wake.radiusPx, vx: 0, vy: 0 };
    carry(point, [{ from: { x: 540, y: 400 }, to: { x: 740, y: 400 } }], 1);
    return point.vx;
  });
  expect(speeds[0]).toBe(wake.maxSpeedPxPerS);
  expect(speeds[1]).toBeGreaterThan(0);
  expect(speeds[1]).toBeLessThan(wake.maxSpeedPxPerS);
  expect(speeds.slice(2)).toEqual([0, 0]);
});

test('an upward diagonal pass carries flakes with it and dies away', () => {
  const snow = createSnowfall(snowfallConfig, 1);
  snow.setBounds(view);
  snow.step(step, [{ from: { x: 1000, y: 700 }, to: { x: 200, y: 100 } }]);
  const moved = snow.flakes.filter((f) => f.vy < 0);
  expect(moved.length).toBeGreaterThan(0);
  expect(moved.every((f) => f.vx < 0 && Math.hypot(f.vx, f.vy) <= wake.maxSpeedPxPerS + 1e-6)).toBe(
    true,
  );
  for (let i = 0; i < (8 * wake.decayS) / step; i++) snow.step(step);
  expect(moved.every((f) => Math.abs(f.vx) < 0.1 && Math.abs(f.vy) < 0.1)).toBe(true);
});

test('powder lifts intermittently over growing banks and follows resize', () => {
  const snow = createSnowfall(snowfallConfig, 1);
  snow.setBounds(view);
  const start = snow.bank.height;
  const visible = () => snow.bank.grains.filter((g) => g.opacity > 0);
  expect(visible()).toHaveLength(0);
  for (let i = 0; i < 160; i++) snow.step(step);
  expect(visible().length).toBeGreaterThan(0);
  expect(snow.bank.height).toBeGreaterThan(start);
  snow.setBounds({ ...view, right: 390, bottom: 844 });
  expect(visible().every((g) => g.x >= 0 && g.x < 390 && g.y < 844 && g.y > 700)).toBe(true);
  for (let i = 0; i < 90; i++) snow.step(step);
  expect(visible()).toHaveLength(0);
  for (let i = 0; i < 3600; i++) snow.step(step);
  expect(snow.bank.height).toBeLessThanOrEqual(390 * drift.maxWidthFraction);
});

test('reduced motion ignores sweeps and keeps a still surface', () => {
  const snow = createSnowfall(reducedSnowfallConfig, 1);
  snow.setBounds(view);
  const before = structuredClone(snow.bank);
  for (let i = 0; i < 160; i++) snow.step(step, [sweep]);
  expect(snow.bank).toEqual(before);
  expect(snow.flakes.every((f) => f.vx === 0 && f.vy === 0)).toBe(true);
});

test('the lower snowbank melts under the hand and grows back', () => {
  const snow = createSnowfall(snowfallConfig, 1);
  snow.setBounds({ left: 0, top: 0, right: 1200, bottom: 800 });
  const top = () => bankSurfaceY(snow.bank, 1100) ?? 0;
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) snow.step(1 / 60);
  };
  const before = top();
  const pass = (depth: number) => {
    for (let x = 1000; x <= 1200; x += 3) snow.dig(x, before + depth, 3);
  };
  pass(25);
  expect(top()).toBeCloseTo(before, 1);
  run(1);
  // One pass leaves a shallow groove, and more passes go deeper.
  const once = top() - before;
  expect(once).toBeGreaterThan(8);
  expect(once).toBeLessThan(35);
  pass(60);
  run(1);
  expect(top() - before).toBeGreaterThan(once + 3);
  // Straight down in one place: the edge stays smooth.
  for (let y = 0; y < 90; y += 3) snow.dig(1100, before + y, 3);
  run(0.3);
  let turns = 0;
  const line = Array.from({ length: 60 }, (_, i) => bankSurfaceY(snow.bank, 1025 + i * 2.5) ?? 0);
  for (let i = 2; i < line.length; i++) {
    const [a, b, c] = [line[i - 2] ?? 0, line[i - 1] ?? 0, line[i] ?? 0];
    if ((b - a) * (c - b) < 0) turns++;
  }
  expect(turns).toBeLessThan(6);
  run(240);
  expect(Math.abs(top() - before)).toBeLessThan(15);
});

test('a visit can start with bare ground that slowly fills', () => {
  const snow = createSnowfall(snowfallConfig, 1, true);
  snow.setBounds({ left: 0, top: 0, right: 1200, bottom: 800 });
  expect(snow.bank.height).toBe(0);
  expect(snow.flakes.every((f) => f.y < 300)).toBe(true);
  const count = snow.flakes.length;
  // An early resize keeps the flakes that still wait above.
  snow.setBounds({ left: 0, top: 0, right: 1200, bottom: 800 });
  expect(snow.flakes).toHaveLength(count);
  for (let i = 0; i < 330 * 60; i++) snow.step(1 / 60);
  expect(snow.bank.height).toBeGreaterThan(150);
  const field = createField(true);
  expect(-field.surface(180)).toBeLessThan(0.1);
  for (let i = 0; i < 30 * 60; i++) field.settle(1 / 60);
  // Slowly at first.
  expect(-field.surface(180)).toBeGreaterThan(2);
  expect(-field.surface(180)).toBeLessThan(12);
  for (let i = 0; i < 270 * 60; i++) field.settle(1 / 60);
  expect(-field.surface(180)).toBeGreaterThan(80);
});
