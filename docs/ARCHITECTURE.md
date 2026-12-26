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

## Development tools

In `pnpm dev`, press the backquote key or add `?debug` to the address for the control panel. `?seed=1&steps=600` shows an exact, paused moment.

## Tests

Unit tests in `tests/unit` cover the simulation with fixed seeds and steps. Browser tests in `tests/e2e` run the production build in Chromium, Firefox and WebKit. A bug fix should come with a test that failed before it.
