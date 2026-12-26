import { expect, test } from 'vitest';
import { reducedSnowfallConfig, snowfallConfig, windWaves } from '../../src/config/snowfall';
import { createRandom } from '../../src/core/random';
import { bankSurfaceY } from '../../src/particles/drift';
import { createSnowfall } from '../../src/particles/snowfall';
import { createWind } from '../../src/particles/wind';

const view = { left: -720, top: -450, right: 720, bottom: 450 };
const stepS = 1 / 60;

function run(seed: number, steps: number, config = snowfallConfig) {
  const snowfall = createSnowfall(config, seed);
  snowfall.setBounds(view);
  for (let i = 0; i < steps; i++) snowfall.step(stepS);
  return snowfall;
}

test('the same seed and step count give the same flakes', () => {
  expect(run(3, 900).flakes).toEqual(run(3, 900).flakes);
  expect(run(3, 900).flakes).not.toEqual(run(4, 900).flakes);
});

test('layer shares and wind weights add up to one', () => {
  expect(snowfallConfig.layers.reduce((sum, layer) => sum + layer.share, 0)).toBeCloseTo(1);
  expect(windWaves.reduce((sum, wave) => sum + wave.weight, 0)).toBeCloseTo(1);
});

test('wind stays inside its limits and changes slowly', () => {
  const wind = createWind(createRandom(1));
  let previous = wind(0, 0);
  let lowest = 0;
  let highest = 0;
  for (let t = stepS; t < 600; t += stepS) {
    const value = wind(t, 0);
    expect(Math.abs(value)).toBeLessThanOrEqual(1);
    expect(Math.abs(value - previous) / stepS).toBeLessThan(0.2);
    lowest = Math.min(lowest, value);
    highest = Math.max(highest, value);
    previous = value;
  }
  expect(lowest).toBeLessThan(-0.5);
  expect(highest).toBeGreaterThan(0.5);
});

test('flakes are recycled out of sight, without a visible jump', () => {
  const snowfall = run(5, 0);
  const count = snowfall.flakes.length;
  let recycled = 0;
  let longestMove = 0;
  let seen = 0;
  // Collected and checked once: an assertion for each flake and step would take seconds.
  const isHidden = (x: number, y: number, radius: number) =>
    x + radius < view.left + 4 ||
    x - radius > view.right - 4 ||
    y + radius < view.top + 4 ||
    y - radius > view.bottom - 4;
  for (let i = 0; i < 3600; i++) {
    const before = snowfall.flakes.map(({ x, y, fade }) => ({ x, y, fade }));
    snowfall.step(stepS);
    snowfall.flakes.forEach((flake, index) => {
      const from = before[index];
      if (!from) throw new Error('A flake appeared during a step');
      const { x, y, previousX, previousY, diameterPx, fade } = flake;
      longestMove = Math.max(longestMove, Math.hypot(x - previousX, y - previousY));
      if (Math.hypot(x - from.x, y - from.y) < 4) return;
      recycled++;
      const radius = diameterPx / 2;
      const wasHidden = from.fade === 0 || isHidden(from.x, from.y, radius);
      const nowHidden = fade === 0 || isHidden(x, y, radius);
      if (!wasHidden || !nowHidden) seen++;
    });
  }
  expect(longestMove).toBeLessThan(4);
  expect(seen).toBe(0);
  expect(snowfall.flakes).toHaveLength(count);
  expect(recycled).toBeGreaterThan(count);
});

test('airborne snow stays evenly spread above the dunes after a minute', () => {
  const cells = new Array<number>(9).fill(0);
  let total = 0;
  const airBottom = view.bottom - (view.bottom - view.top) * 0.15;
  const cellHeight = (airBottom - view.top) / 3;
  for (let seed = 0; seed < 40; seed++) {
    for (const flake of run(seed, 3600).flakes) {
      if (flake.settleS >= 0) continue;
      if (Math.abs(flake.x) >= 720 || flake.y < view.top || flake.y >= airBottom) continue;
      const cell =
        Math.floor((flake.x + 720) / 480) + 3 * Math.floor((flake.y - view.top) / cellHeight);
      cells[cell] = (cells[cell] ?? 0) + 1;
      total++;
    }
  }
  for (const count of cells) {
    // The shared wind can gather flakes slightly; no cell should become a lasting clump.
    expect(count / (total / 9)).toBeGreaterThan(0.85);
    expect(count / (total / 9)).toBeLessThan(1.15);
  }
}, 15_000);

test('resizing keeps visible flakes and fills the new area at the same density', () => {
  const snowfall = run(9, 60);
  const keptX = snowfall.flakes.map(({ x }) => x);
  // Many small steps, as when a window edge is dragged.
  for (let grow = 1; grow <= 900; grow++) {
    snowfall.setBounds({ ...view, right: view.right + grow });
  }
  const nowX = new Set(snowfall.flakes.map(({ x }) => x));
  expect(keptX.every((x) => nowX.has(x))).toBe(true);
  const added = snowfall.flakes.filter(({ x }) => x > view.right + 8).length;
  const expected = 0.9 * 0.9 * snowfallConfig.flakesPerMegapixel;
  expect(Math.abs(added - expected)).toBeLessThan(4 * Math.sqrt(expected));
  snowfall.setBounds(view);
  expect(snowfall.flakes.every(({ x }) => x < view.right + 8)).toBe(true);
  for (const flake of snowfall.flakes) {
    const surfaceY = bankSurfaceY(snowfall.bank, flake.x);
    if (surfaceY !== undefined) {
      expect(flake.y + flake.diameterPx / 2).toBeLessThanOrEqual(surfaceY + 1e-6);
    }
  }
});

test('flakes settle on the dune and never pass below it', () => {
  const snowfall = run(7, 0);
  for (const flake of snowfall.flakes) {
    const surfaceY = bankSurfaceY(snowfall.bank, flake.x);
    if (surfaceY !== undefined) {
      expect(flake.y + flake.diameterPx / 2).toBeLessThanOrEqual(surfaceY + 1e-6);
    }
  }
  const wasSettled = new Array<boolean>(snowfall.flakes.length).fill(false);
  let landed = 0;
  let landedInFront = 0;
  for (let i = 0; i < 2400; i++) {
    snowfall.step(stepS);
    snowfall.flakes.forEach((flake, index) => {
      const surfaceY = bankSurfaceY(snowfall.bank, flake.x);
      const bottom = flake.y + flake.diameterPx / 2;
      if (surfaceY !== undefined) {
        if (flake.settleS >= 0) expect(Math.abs(bottom - surfaceY)).toBeLessThan(1e-6);
        else expect(bottom).toBeLessThanOrEqual(surfaceY + 1e-6);
      }
      if (flake.settleS >= 0 && !wasSettled[index]) {
        wasSettled[index] = true;
        landed++;
        if (flake.inFront) landedInFront++;
      }
    });
  }
  expect(landed).toBeGreaterThan(20);
  expect(landedInFront).toBeGreaterThan(0);
});

test('a landed flake rests, fades, then returns above the view', () => {
  const snowfall = run(3, 0);
  const target = snowfall.flakes.find((flake) => flake.inFront) ?? snowfall.flakes[0];
  if (!target) throw new Error('No flakes');
  let guard = 0;
  while (target.settleS < 0 && guard++ < 3600) snowfall.step(stepS);
  expect(target.settleS).toBeGreaterThanOrEqual(0);
  const surfaceY = bankSurfaceY(snowfall.bank, target.x);
  if (surfaceY === undefined) throw new Error('A landed flake is not over the dune');
  expect(target.y + target.diameterPx / 2).toBeCloseTo(surfaceY, 6);
  expect(target.vx).toBe(0);
  expect(target.vy).toBe(0);
  expect(target.fade).toBe(1);
  const restSteps = Math.floor(snowfallConfig.settleRestS / stepS);
  for (let i = 0; i < restSteps - 1; i++) {
    snowfall.step(stepS);
    expect(target.settleS).toBeGreaterThanOrEqual(0);
    expect(target.fade).toBe(1);
  }
  let sawFade = false;
  let sawGone = false;
  let respawned = false;
  for (let i = 0; i < 120; i++) {
    snowfall.step(stepS);
    if (target.settleS < 0) {
      respawned = true;
      break;
    }
    if (target.fade > 0 && target.fade < 1) sawFade = true;
    if (target.fade === 0) sawGone = true;
  }
  expect(sawFade).toBe(true);
  expect(sawGone).toBe(true);
  expect(respawned).toBe(true);
  expect(target.y + target.diameterPx / 2).toBeLessThanOrEqual(view.top);
});

test('reduced motion is slower, sparser and falls straight', () => {
  const calm = run(2, 0, reducedSnowfallConfig);
  expect(calm.flakes.length).toBeLessThan(run(2, 0).flakes.length * 0.6);
  const before = calm.flakes.map(({ x }) => x);
  calm.step(stepS);
  calm.flakes.forEach((flake, index) => {
    if (flake.settleS >= 0) return;
    if (flake.y > flake.previousY) expect(flake.x).toBe(before[index]);
    expect((flake.y - flake.previousY) / stepS).toBeLessThan(30);
  });
});
