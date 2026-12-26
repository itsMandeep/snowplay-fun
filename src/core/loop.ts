import { loopConfig } from '../config/loop';
import { createClock } from './clock';

export interface FrameTiming {
  gapMs: number;
  workMs: number;
}

interface LoopHandlers {
  step: (stepS: number) => void;
  /** `blend` lies between the previous step (0) and the latest one (1). */
  render: (blend: number) => void;
}

/** The only place that requests animation frames. */
export function createLoop({ step, render }: LoopHandlers) {
  const clock = createClock(loopConfig, step);
  const listeners = new AbortController();
  let request = 0;
  let last: number | undefined;
  let paused = false;
  let onFrame: ((timing: FrameTiming) => void) | undefined;

  function frame(now: number) {
    request = requestAnimationFrame(frame);
    const gapMs = last === undefined ? 0 : now - last;
    last = now;
    const start = onFrame ? performance.now() : 0;
    if (!paused) render(clock.advance(gapMs));
    onFrame?.({ gapMs, workMs: performance.now() - start });
  }
  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    // Forget the time, so a return from a hidden tab continues where it left off.
    last = undefined;
  }
  function start() {
    if (!request && !document.hidden) request = requestAnimationFrame(frame);
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stop();
      else start();
    },
    { signal: listeners.signal },
  );
  start();

  return {
    get paused() {
      return paused;
    },
    set paused(value: boolean) {
      paused = value;
    },
    stepBy(count: number) {
      clock.stepBy(count);
      render(1);
    },
    /** One observer, used by the development overlay. */
    observe(callback: (timing: FrameTiming) => void) {
      onFrame = callback;
    },
    destroy() {
      stop();
      listeners.abort();
    },
  };
}

export type Loop = ReturnType<typeof createLoop>;
