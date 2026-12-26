---
name: bug-investigation
description: Find and fix a bug from evidence. Use when something is broken, flaky or looks wrong.
---

# Bug investigation

1. Write a check that fails on this exact symptom: a unit test or a browser test with a fixed seed and steps. If you cannot reproduce it, say what you tried and ask for steps or a recording.
2. Place it in one layer: input, simulation or rendering. `?seed=1&steps=600` gives a paused, repeatable moment.
3. Test one theory and change one thing at a time.
4. Fix the cause, keep the check as a regression test, and run `pnpm validate`.

Fix only this bug. Report others.
