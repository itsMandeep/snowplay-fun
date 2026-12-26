import type { Playground } from '../physics/playground';
import { createPlayLayer } from './playground';
import { Application, Container, Ticker } from 'pixi.js';
import { environment, type Palette } from '../config/environment';
import { createAtmosphere } from '../environment/atmosphere';
import type { Bounds, Flake } from '../particles/snowfall';
import type { Bank } from '../particles/drift';
import { createBankView } from './bank';
import { foregroundLayout, stageLayout } from '../snow/field';
import { nightSnow, paleSnow } from '../config/stage';
import { createFlakeLayers } from './flakes';
import { createViewport } from './viewport';

interface SceneOptions {
  /** The sky, or nothing when the page behind the canvas shows through. */
  palette: Palette | undefined;
  /** The page element whose top edge carries the snow. */
  stage: HTMLElement | undefined;
  game: Playground | undefined;
  /** Called with the visible world area before the first draw and after every resize. */
  onView: (visible: Bounds, foreground: ReturnType<typeof foregroundLayout>) => void;
  getBank: () => Bank;
  getFlakes: () => readonly Readonly<Flake>[];
}

export async function createScene(
  root: HTMLElement,
  { palette, stage, game, onView, getFlakes, getBank }: SceneOptions,
) {
  // Pixi registers its scheduler on a separate ticker even with autoStart disabled.
  Ticker.system.autoStart = false;
  Ticker.system.stop();
  const app = new Application();
  try {
    await app.init({
      preference: ['webgl'],
      autoStart: false,
      autoDensity: true,
      antialias: true,
      backgroundAlpha: palette ? 1 : 0,
      width: 1,
      height: 1,
    });
  } catch (error) {
    app.stage.destroy();
    console.warn('WebGL initialization failed', error);
    return null;
  }
  const canvas = app.canvas;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute(
    'aria-label',
    game
      ? 'A winter night. Sweep the snow to make balls, flick to throw them or stack them into snowmen.'
      : 'A winter night with gently falling snow.',
  );
  canvas.style.touchAction = 'pinch-zoom';
  const sky = palette && app.stage.addChild(createAtmosphere(palette));
  const bank = createBankView(palette ? nightSnow : paleSnow);
  const world = app.stage.addChild(new Container());
  const flakes = createFlakeLayers(palette ? undefined : 0xededed);
  const play = game ? createPlayLayer(game) : undefined;
  world.addChild(flakes.behind);
  if (play) world.addChild(play.under);
  world.addChild(bank.view);
  if (play) world.addChild(play.view);
  world.addChild(flakes.powder, flakes.inFront);
  let view: ReturnType<typeof createViewport>;
  let panel: Bounds | undefined;
  let lastBlend = 1;
  root.append(canvas);

  function render(blend: number) {
    lastBlend = blend;
    play?.draw(blend);
    const state = getBank();
    bank.draw(state);
    flakes.draw(getFlakes(), blend, state.grains, panel);
    app.render();
  }

  function layout() {
    const width = Math.max(1, root.clientWidth);
    const height = Math.max(1, root.clientHeight);
    const style = getComputedStyle(root);
    const insets = {
      left: parseFloat(style.paddingLeft),
      right: parseFloat(style.paddingRight),
      top: parseFloat(style.paddingTop),
      bottom: parseFloat(style.paddingBottom),
    };
    view = createViewport(width, height, insets);
    world.position.copyFrom(view.origin);
    world.scale.set(view.scale);
    const topLeft = view.screenToWorld({ x: 0, y: 0 });
    const bottomRight = view.screenToWorld({ x: width, y: height });
    const visible = {
      left: topLeft.x,
      top: topLeft.y,
      right: bottomRight.x,
      bottom: bottomRight.y,
    };
    const edge = stage?.getBoundingClientRect();
    if (edge) {
      const from = view.screenToWorld({ x: edge.left, y: edge.top });
      const to = view.screenToWorld({ x: edge.right, y: edge.bottom });
      panel = { left: from.x, top: from.y, right: to.x, bottom: to.y };
    }
    const foreground = edge
      ? stageLayout({
          left: view.screenToWorld({ x: edge.left, y: 0 }).x,
          right: view.screenToWorld({ x: edge.right, y: 0 }).x,
          top: view.screenToWorld({ x: 0, y: edge.top }).y,
        })
      : foregroundLayout(visible);
    onView(visible, foreground);
    play?.layout(foreground);
    sky?.setSize(width, height);
    app.renderer.resize(width, height, Math.min(devicePixelRatio, environment.maxResolution));
    // Resizing clears the canvas, so draw at once instead of waiting for the next frame.
    render(lastBlend);
  }

  let density = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
  function updateDensity() {
    density.removeEventListener('change', updateDensity);
    density = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    density.addEventListener('change', updateDensity);
    layout();
  }
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  density.addEventListener('change', updateDensity);
  canvas.addEventListener('webglcontextrestored', layout);
  layout();
  return {
    canvas,
    toWorld: (point: { x: number; y: number }) =>
      view.clientToWorld(point, canvas.getBoundingClientRect()),
    render,
    destroy() {
      play?.destroy();
      bank.destroy();
      observer.disconnect();
      density.removeEventListener('change', updateDensity);
      canvas.removeEventListener('webglcontextrestored', layout);
      app.destroy(true, { children: true, texture: true, textureSource: true });
    },
  };
}
