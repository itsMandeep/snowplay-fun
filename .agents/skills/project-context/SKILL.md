---
name: project-context
description: Load the project context and get ready to build. Use when someone says "take the context and let's start", at the start of a session, or after losing context.
---

# Project context

1. Read `AGENTS.md`, `docs/FEATURES.md` and `docs/ARCHITECTURE.md`.
2. Run `git status` and `git log --oneline -10`. Understand existing changes before editing.
3. Check `node --version` against `.node-version`. If it does not match, say what to install and stop.
4. If `node_modules` is missing, run `pnpm install`.
5. Answer in five lines at most: what Snowplay is, the state of the tree, anything missing. Then ask what to build.

Do not start a change until the person has said what they want.
