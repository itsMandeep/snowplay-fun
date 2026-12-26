# Contributing

Bug reports and small, focused pull requests are welcome. For a new feature, open an issue first. Snowplay aims to stay calm and simple: no scores, levels or timers.

1. Install the packages and test browsers:

   ```sh
   pnpm install
   pnpm exec playwright install chromium firefox webkit
   ```

2. Make your change on a branch, with one subject per commit.
3. Run `pnpm validate`. It checks types, lint, formatting and unit tests, then builds and runs the browser tests.
4. For a visual change, add before and after pictures at the same window size, and a recording if motion changed.

| Command         | Use                                   |
| --------------- | ------------------------------------- |
| `pnpm dev`      | Local development server              |
| `pnpm test`     | Unit tests                            |
| `pnpm test:e2e` | Browser tests. Run `pnpm build` first |
| `pnpm lint:fix` | Fix lint problems                     |
| `pnpm format`   | Format all files                      |

Code rules are in [ARCHITECTURE](docs/ARCHITECTURE.md). Add only pictures and code that you have the right to share under the MIT licence. A song needs a licence that allows sharing, and a line in the README credits.
