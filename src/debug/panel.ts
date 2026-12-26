import type { SnowfallConfig } from '../config/snowfall';
import type { FrameTiming, Loop } from '../core/loop';

interface DebugOptions {
  loop: Loop;
  params: URLSearchParams;
  config: Readonly<SnowfallConfig>;
  restart: (config: Readonly<SnowfallConfig>, bare?: boolean) => void;
  countFlakes: () => number;
}

type NumberKey = {
  [Key in keyof SnowfallConfig]: SnowfallConfig[Key] extends number ? Key : never;
}[keyof SnowfallConfig];

const sliders: readonly { key: NumberKey; label: string; max: number }[] = [
  { key: 'flakesPerMegapixel', label: 'Flakes per megapixel', max: 400 },
  { key: 'fallBasePxPerS', label: 'Fall base, px/s', max: 150 },
  { key: 'fallPerDiameterPx', label: 'Fall per px of size', max: 40 },
  { key: 'maxSwayPxPerS', label: 'Sway limit, px/s', max: 80 },
  { key: 'maxWindPxPerS', label: 'Wind limit, px/s', max: 120 },
];
const overlayIntervalMs = 500;

/**
 * Development only. Press ` to open it, or add ?debug to the address.
 * ?seed=1&steps=600 shows an exact, paused moment for still captures.
 */
export function createDebugPanel({ loop, params, config, restart, countFlakes }: DebugOptions) {
  const listeners = new AbortController();
  const { signal } = listeners;
  // Sliders change this copy. The snowfall reads it live, so most changes need no restart.
  const tuned: SnowfallConfig = { ...config };
  restart(tuned, true);

  const panel = document.createElement('aside');
  panel.hidden = !params.has('debug');
  panel.style.cssText =
    'position:fixed;top:12px;left:12px;z-index:1;padding:12px;width:240px;font:12px ui-monospace,monospace;color:#dde5ee;background:#0b101ae6;border:1px solid #334';
  const stats = document.createElement('pre');
  stats.style.margin = '0 0 8px';
  panel.append(stats);

  const refresh: Array<() => void> = [];
  for (const { key, label, max } of sliders) {
    const row = document.createElement('label');
    const name = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range';
    input.max = String(max);
    input.step = max > 100 ? '1' : '0.5';
    input.value = String(tuned[key]);
    input.style.width = '100%';
    const showValue = () => (name.textContent = `${label}: ${tuned[key]}`);
    showValue();
    refresh.push(() => {
      input.value = String(tuned[key]);
      showValue();
    });
    input.addEventListener(
      'input',
      () => {
        tuned[key] = Number(input.value);
        showValue();
        if (key === 'flakesPerMegapixel') restart(tuned);
      },
      { signal },
    );
    row.append(name, input);
    panel.append(row);
  }

  function addButton(label: string, onClick: (button: HTMLButtonElement) => void) {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener(
      'click',
      () => {
        onClick(button);
      },
      { signal },
    );
    panel.append(button);
    return button;
  }
  const pause = addButton('Pause', () => {
    setPaused(!loop.paused);
  });
  function setPaused(paused: boolean) {
    loop.paused = paused;
    pause.textContent = paused ? 'Play' : 'Pause';
  }
  addButton('Step', () => {
    setPaused(true);
    loop.stepBy(1);
  });
  addButton('Restart', () => {
    restart(tuned);
    if (loop.paused) loop.stepBy(0);
  });
  addButton('Copy', (button) => {
    navigator.clipboard.writeText(JSON.stringify(tuned, null, 2)).then(
      () => (button.textContent = 'Copied'),
      () => (button.textContent = 'Copy failed'),
    );
  });

  let gaps: number[] = [];
  let work: number[] = [];
  let sinceUpdateMs = 0;
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  loop.observe(({ gapMs, workMs }: FrameTiming) => {
    if (panel.hidden || gapMs === 0) return;
    gaps.push(gapMs);
    work.push(workMs);
    sinceUpdateMs += gapMs;
    if (sinceUpdateMs < overlayIntervalMs) return;
    stats.textContent = [
      `fps     ${(1000 / mean(gaps)).toFixed(0)}`,
      `gap max ${Math.max(...gaps).toFixed(1)} ms`,
      `work    ${mean(work).toFixed(2)} ms, max ${Math.max(...work).toFixed(2)}`,
      `flakes  ${countFlakes()}`,
    ].join('\n');
    gaps = [];
    work = [];
    sinceUpdateMs = 0;
  });

  addEventListener(
    'keydown',
    (event) => {
      if (event.key === '`') panel.hidden = !panel.hidden;
    },
    { signal },
  );
  document.body.append(panel);

  const steps = Number(params.get('steps') ?? 0);
  if (steps > 0) {
    setPaused(true);
    loop.stepBy(steps);
  }
  return {
    setConfig(config: Readonly<SnowfallConfig>) {
      Object.assign(tuned, config);
      for (const update of refresh) update();
      restart(tuned);
      if (loop.paused) loop.stepBy(0);
    },
    destroy() {
      listeners.abort();
      panel.remove();
    },
  };
}
