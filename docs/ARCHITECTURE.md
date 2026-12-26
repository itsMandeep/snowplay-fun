# Architecture

## Modules

| Folder             | Owns                                             |
| ------------------ | ------------------------------------------------ |
| `src/core`         | Startup, the game loop, clock and seeded random  |
| `src/config`       | Typed values to tune, with units                 |
| `src/environment`  | Background atmosphere                            |
| `src/particles`    | Falling flakes, wind and small effects           |
| `src/snow`         | The snow height field                            |
| `src/physics`      | Snowballs, stacks and collisions                 |
| `src/creations`    | Igloo, rides, Santa and tree                     |
| `src/interactions` | Pointer input and throwing                       |
| `src/rendering`    | PixiJS drawing                                   |
| `src/ui`           | HTML controls                                    |
| `src/audio`        | Songs                                            |
| `src/debug`        | Development tools, left out of production builds |

## Rules

- **One loop.** A single `requestAnimationFrame` loop owns time. PixiJS never runs its own ticker.
- **Rendering only reads.** Input and simulation change state; rendering draws it.
- **No magic numbers.** Values to tune live in `src/config`, with units in the name or a comment.
- **Seeded randomness.** Simulation code never calls `Math.random()` or reads the clock; startup and the UI may.
- **Clean up.** Whatever creates listeners, textures or bodies also destroys them.
- **Light loops.** Avoid creating objects per particle per frame.

## Add a feature

Follow how the bus is built:

1. **Values:** its size, seats and speed are an entry in `rideSpecs` in `src/config/rides.ts`.
2. **State:** `src/physics/playground.ts` builds it from a row of balls, or on request through `summon`. `src/creations/ride.ts` moves it.
3. **Drawing:** `src/rendering/rides.ts` has one art maker for each ride kind.
4. **Controls:** the **+** menu button is in `index.html` (`data-make`), and `choose` in `src/ui/deck.ts` handles it.
5. **Tests:** simulation tests go in `tests/unit`, and the player's path in `tests/e2e`.
6. **Docs:** add a row to [FEATURES](FEATURES.md).

## Development tools

In `pnpm dev`, press the backquote key or add `?debug` to the address for the control panel. `?seed=1&steps=600` shows an exact, paused moment.

## Tests

Unit tests in `tests/unit` cover the simulation with fixed seeds and steps. Browser tests in `tests/e2e` run the production build in Chromium, Firefox and WebKit. A bug fix should come with a test that failed before it.
