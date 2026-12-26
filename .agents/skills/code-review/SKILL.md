---
name: code-review
description: Review a change for faults and scope. Use before opening a pull request.
---

# Code review

1. Fix the range: uncommitted work, or `git diff main...HEAD`.
2. Read the request, the whole diff, then the code around it.
3. Check in this order: wrong behaviour, rules in `docs/ARCHITECTURE.md`, frame-rate dependence, leaks, allocation in loops, unsafe input, missing tests.
4. Prove each finding with an input or a sequence of events, or mark it uncertain.

Report findings by severity with `file:line` and a suggested fix. Say plainly if there are none. Do not fix until asked.
