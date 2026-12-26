import { expect, it } from 'vitest';
import { wish } from '../../src/config/wish';
import { createPlayground } from '../../src/physics/playground';

it('reverses a departing wish, then clears the snowmen after the last greeting', () => {
  const game = createPlayground(7);
  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) game.step(1 / 60, false);
  };

  game.makeWish();
  advance(wish.durationS - 0.5);
  game.makeWish();
  expect(game.wishRiseAge).toBeCloseTo(0.5);
  expect(game.wishAge).toBe(0);
  advance(wish.durationS + 1 / 60);
  expect(game.wishAge).toBeUndefined();

  game.makeWish();
  expect(game.wishRiseAge).toBe(0);
  advance(0.3);
  game.reset();
  expect(game.wishAge).toBeUndefined();
});
