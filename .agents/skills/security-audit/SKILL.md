---
name: security-audit
description: Check a change for security and privacy faults. Use after a big change, when adding a dependency, and before publishing.
---

# Security audit

Snowplay is a static page with no accounts and no server.

1. Search the range for keys, tokens, email addresses and local paths. Report where, never the value.
2. Run `pnpm audit` if `package.json` or the lockfile changed.
3. Look for `innerHTML`, `eval` or `HTMLText` fed from outside the code, and check any URL or typed input for type and size.
4. List the network requests of the production build. Flag anything unexpected.

Review only.
