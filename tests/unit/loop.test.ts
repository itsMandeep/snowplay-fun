import { expect, test } from 'vitest';
import { loopConfig } from '../../src/config/loop';
import { createClock } from '../../src/core/clock';
import { createRandom } from '../../src/core/random';

function countSteps(frameMs: number, frames: number) {
  let steps = 0;
  const clock = createClock(loopConfig, () => steps++);
  for (let i = 0; i < frames; i++) clock.advance(frameMs);
  return steps;
}

test('simulated time does not depend on the display rate', () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    expect(Math.abs(countSteps(1000 / hz, hz * 10) - 600)).toBeLessThanOrEqual(1);
  }
});

test('a long gap is cut to the limit', () => {
  const limit = Math.round(loopConfig.maxGapMs / loopConfig.stepMs);
  expect(countSteps(60_000, 1)).toBeLessThanOrEqual(limit);
  expect(countSteps(60_000, 1)).toBeGreaterThanOrEqual(limit - 1);
  expect(countSteps(-50, 1)).toBe(0);
});

test('reports the position between two steps', () => {
  const clock = createClock({ stepMs: 10, maxGapMs: 100 }, () => undefined);
  expect(clock.advance(25)).toBeCloseTo(0.5);
  clock.stepBy(3);
  expect(clock.advance(0)).toBe(0);
});

test('random values repeat for a seed and stay in range', () => {
  const a = createRandom(7);
  const b = createRandom(7);
  const values = Array.from({ length: 10_000 }, a);
  expect(values).toEqual(Array.from({ length: 10_000 }, b));
  expect(createRandom(8)()).not.toBe(values[0]);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...values)).toBeLessThan(1);
  expect(values.reduce((sum, value) => sum + value) / values.length).toBeCloseTo(0.5, 1);
});
