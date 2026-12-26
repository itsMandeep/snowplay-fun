import { createPlayground } from '../physics/playground';
import { listenForPlay } from '../interactions/play';
import { play } from '../config/play';
import type { RideKind } from '../config/rides';
import { fullLine, rowLine } from '../ui/lines';
import { mountDeck } from '../ui/deck';
import { foregroundLayout } from '../snow/field';
import { studies } from '../config/environment';
import { reducedSnowfallConfig, snowfallConfig, type SnowfallConfig } from '../config/snowfall';
import { listenForBreeze, type Sweep } from '../interactions/breeze';
import { createSnowfall } from '../particles/snowfall';
import type { Bounds } from '../particles/snowfall';
import { createScene } from '../rendering/scene';
import { createLoop } from './loop';
import { mountControls, mountStage } from '../ui/controls';
import { bankSurfaceY } from '../particles/drift';

/** Distance between two cuts along a sweep. */
const digStepPx = 3;

export async function bootstrap(root: HTMLElement) {
  const query = new URLSearchParams(location.search);
  const params = import.meta.env.DEV ? query : null;
  const study = params?.get('study');
  // Every visit gets its own snowfall. Development can ask for a repeatable one.
  const seed = Number(params?.get('seed') ?? Date.now());

  let control: ReturnType<typeof listenForPlay> | undefined;
  let layout = foregroundLayout({ left: 0, top: 0, right: 1, bottom: 1 });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const currentConfig = () => (reducedMotion.matches ? reducedSnowfallConfig : snowfallConfig);
  let breeze: ReturnType<typeof listenForBreeze> | undefined = undefined;
  let visible: Bounds | undefined;
  // The ground starts bare. `?snow=ready` skips the wait.
  const clear = study == null && query.get('snow') !== 'ready';
  let snowfall = createSnowfall(currentConfig(), seed, clear);
  const game =
    study == null
      ? createPlayground(
          seed,
          (x) => {
            const world = layout.x + x * layout.scale;
            const bank = bankSurfaceY(snowfall.bank, world);
            return ((bank ?? visible?.bottom ?? 0) - layout.y) / layout.scale;
          },
          () => [
            ((visible?.left ?? 0) - layout.x) / layout.scale,
            ((visible?.right ?? 0) - layout.x) / layout.scale,
            ((visible?.top ?? 0) - layout.y) / layout.scale,
          ],
          clear,
        )
      : undefined;
  function restart(config: Readonly<SnowfallConfig> = currentConfig(), bare = false) {
    breeze?.reset();
    snowfall = createSnowfall(config, seed, bare && clear);
    if (visible) snowfall.setBounds(visible);
  }

  const stage = study == null ? mountStage(root) : undefined;
  const scene = await createScene(root, {
    game,
    stage: stage?.edge,
    palette: stage ? undefined : studies[study === 'neutral' || study === 'dusk' ? study : 'blue'],
    onView(bounds, foreground) {
      breeze?.reset();
      control?.cancel();
      layout = foreground;
      visible = bounds;
      snowfall.setBounds(bounds);
    },
    getBank: () => snowfall.bank,
    getFlakes: () => snowfall.flakes,
  });
  if (!scene) {
    root.setAttribute('role', 'status');
    root.textContent =
      'Snowplay needs WebGL. Please enable hardware acceleration or try another browser.';
    return null;
  }

  if (import.meta.env.DEV && game) Object.assign(window, { __play: game });
  const input = listenForBreeze(scene.canvas, scene.toWorld);
  breeze = input;
  let removeControls: (() => void) | undefined;
  let deck: ReturnType<typeof mountDeck>;
  let showDriving: ((kind: RideKind | undefined) => void) | undefined;
  if (game) {
    control = listenForPlay(
      scene.canvas,
      (a) => {
        const world = scene.toWorld(a);
        return { x: (world.x - layout.x) / layout.scale, y: (world.y - layout.y) / layout.scale };
      },
      () => layout.scale,
      game,
    );
    const controls = mountControls(root, game.drive, () => {
      control?.cancel();
      game.reset();
      deck?.reset();
      restart(currentConfig(), true);
    });
    removeControls = controls?.remove;
    showDriving = controls?.showDriving;
    if (stage) deck = mountDeck(root, game);
  }
  const landing = game && {
    surface: (worldX: number) => {
      const x = (worldX - layout.x) / layout.scale;
      const y = game.field.surface(x);
      return y === 0 ? undefined : layout.y + layout.scale * y;
    },
    add: (worldX: number, diameter: number) => {
      if (!game.field.full)
        game.field.add((worldX - layout.x) / layout.scale, (diameter / layout.scale) * 0.28);
    },
  };
  /** The hand melts the lower snowbank wherever it passes through it. */
  function digBank({ from, to }: Sweep) {
    if (!game?.digsBank) return;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const travel = Math.hypot(dx, dy);
    const count = Math.ceil(travel / digStepPx);
    const step = travel / count;
    for (let i = 1; i <= count; i++) {
      const x = from.x + (dx * i) / count;
      const y = from.y + (dy * i) / count;
      const top = bankSurfaceY(snowfall.bank, x);
      if (top === undefined || y < top - play.reach) continue;
      const cleared = snowfall.dig(x, y, step, game.held !== undefined);
      if (!cleared) continue;
      const { scale } = layout;
      game.gather(
        { x: (x - layout.x) / scale, y: (y - layout.y) / scale },
        cleared / scale ** 2,
        dx / count / scale,
        dy / count / scale,
      );
    }
  }
  const loop = createLoop({
    step: (stepS) => {
      input.path.forEach(digBank);
      snowfall.step(stepS, input.path, landing);
      game?.step(stepS, reducedMotion.matches);
      deck?.update();
      if (game) stage?.tell(rowLine(game.rowSize) ?? (game.field.full ? fullLine : undefined));
      showDriving?.(game?.ride?.phase === 'drive' ? game.ride.kind : undefined);
      input.path.length = 0;
    },
    render: scene.render,
  });
  const onMotionChange = () => {
    if (debug) debug.setConfig(currentConfig());
    else restart();
  };
  reducedMotion.addEventListener('change', onMotionChange);

  let debug:
    { destroy: () => void; setConfig: (config: Readonly<SnowfallConfig>) => void } | undefined;
  if (import.meta.env.DEV && params) {
    const { createDebugPanel } = await import('../debug/panel');
    debug = createDebugPanel({
      loop,
      params,
      config: currentConfig(),
      restart,
      countFlakes: () => snowfall.flakes.length,
    });
  }

  return {
    destroy() {
      control?.destroy();
      removeControls?.();
      deck?.destroy();
      stage?.remove();
      input.destroy();
      debug?.destroy();
      reducedMotion.removeEventListener('change', onMotionChange);
      loop.destroy();
      scene.destroy();
    },
  };
}
