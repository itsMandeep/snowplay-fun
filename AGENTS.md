# Guide for AI coding assistants

Snowplay is a calm snow playground in the browser. No scores, levels or timers. How it feels and moves matters more than the number of features.

## Start here

When someone says "take the context and let's start", follow [project-context](.agents/skills/project-context/SKILL.md). Otherwise read [FEATURES](docs/FEATURES.md) and [ARCHITECTURE](docs/ARCHITECTURE.md), and run `git status`.

## Commands

| Command                | Use                                         |
| ---------------------- | ------------------------------------------- |
| `pnpm install`         | Install the locked dependencies             |
| `pnpm dev`             | Local development server                    |
| `pnpm build`           | Production build in `dist/`                 |
| `pnpm validate:static` | Types, lint, formatting and unit tests      |
| `pnpm validate`        | All of the above, a build and browser tests |
| `pnpm format`          | Format all files                            |

Browser tests need `pnpm exec playwright install chromium firefox webkit` once.

## Rules

- TypeScript (strict), PixiJS, Vite, Vitest and Playwright. Keep to the requested scope, and ask before adding a dependency.
- Follow the code rules in [ARCHITECTURE](docs/ARCHITECTURE.md).
- Small commits, one subject each. Never push, publish or deploy unless asked.
- Never discard changes you did not make.
- Never commit secrets, or songs and artwork without a licence that allows it.

## Done means

- The request is met and nothing extra was added.
- `pnpm validate` passes, or you report the failures with their output.
- A visual change has before and after pictures, and the person has looked at it.
- [FEATURES](docs/FEATURES.md) and [ARCHITECTURE](docs/ARCHITECTURE.md) still match the code.

## Skills

Task guides in `.agents/skills/`. Open the one that fits.

| Skill                                                            | Use                                              |
| ---------------------------------------------------------------- | ------------------------------------------------ |
| [project-context](.agents/skills/project-context/SKILL.md)       | Load the project context and get ready to build  |
| [plan-feature](.agents/skills/plan-feature/SKILL.md)             | Plan a new feature before writing code           |
| [bug-investigation](.agents/skills/bug-investigation/SKILL.md)   | Find and fix a bug from evidence                 |
| [code-review](.agents/skills/code-review/SKILL.md)               | Review a change for faults and scope             |
| [browser-testing](.agents/skills/browser-testing/SKILL.md)       | Write and run the Playwright browser tests       |
| [performance-audit](.agents/skills/performance-audit/SKILL.md)   | Measure frame pacing and memory                  |
| [security-audit](.agents/skills/security-audit/SKILL.md)         | Check a change for security and privacy faults   |
| [pixijs-development](.agents/skills/pixijs-development/SKILL.md) | Draw with PixiJS the way this project does       |
| [interaction-design](.agents/skills/interaction-design/SKILL.md) | Design pointer, touch and keyboard interactions  |
| [motion-design](.agents/skills/motion-design/SKILL.md)           | Animate characters, rides and effects            |
| [physics-tuning](.agents/skills/physics-tuning/SKILL.md)         | Tune how snowballs, snowmen and rides move       |
| [snow-simulation](.agents/skills/snow-simulation/SKILL.md)       | Change how snow falls, piles up and is swept     |
| [visual-polish](.agents/skills/visual-polish/SKILL.md)           | Improve the look of something that already works |
| [pixijs](.agents/skills/pixijs/SKILL.md)                         | PixiJS 8 reference                               |
