---
name: performance-audit
description: Measure frame pacing and memory. Use when a change adds drawing, particles or bodies.
---

# Performance audit

1. Run `pnpm build` and `pnpm preview`, in a real browser with a visible window.
2. Compare before and after with the same window size and seed, three times each.
3. If frames got slower, profile and name the function or draw cost.
4. Check memory after ten resets.

Report the machine, browser and numbers. Suggest the smallest remedy.
