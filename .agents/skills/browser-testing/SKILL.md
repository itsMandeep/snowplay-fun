---
name: browser-testing
description: Write and run the Playwright browser tests. Use after a change that affects input, drawing or controls.
---

# Browser testing

1. Install the browsers once, after telling the person about the download: `pnpm exec playwright install chromium firefox webkit`.
2. Run `pnpm build` first, because tests use `dist/`. Then `pnpm test:e2e`.
3. Write tests from the player's view and collect console errors. Control time with `?seed=1&steps=600`, never with waits.
4. A new test must fail when the feature is broken.
