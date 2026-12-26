---
name: pixijs-development
description: Draw with PixiJS the way this project does. Use for any work in src/rendering.
---

# Pixijs development

1. Look up APIs in the `pixijs` skill and open only the topic you need. Where it differs from this file, this file wins: no Pixi ticker, no 3D, no added packages.
2. Initialise with `await app.init(...)` and `autoStart: false`. The game loop calls render.
3. Read the state and write only display objects.
4. Create textures once, in one owner, and destroy them with it.
5. Check at 1x and 2x, after a resize and after teardown.
