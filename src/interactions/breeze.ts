import { wake } from '../config/breeze';

interface Point {
  x: number;
  y: number;
}
export interface Sweep {
  from: Point;
  to: Point;
}

/** Keep each bend of a fast sweep until the next simulation step. */
export function listenForBreeze(canvas: HTMLCanvasElement, toWorld: (point: Point) => Point) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const path: Sweep[] = [];
  let last: Point | undefined;
  let pointer: number | undefined;
  function end() {
    last = undefined;
    pointer = undefined;
  }
  function reset() {
    end();
    path.length = 0;
  }
  function move(event: PointerEvent) {
    if (!event.isPrimary || document.hidden) return;
    const to = toWorld({ x: event.clientX, y: event.clientY });
    if (last && pointer === event.pointerId && event.type === 'pointermove') {
      if (path.length === wake.maxSegments) path.shift();
      path.push({ from: last, to });
    }
    last = to;
    pointer = event.pointerId;
  }
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (!event.isPrimary) return;
      if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
      move(event);
    },
    { signal },
  );
  canvas.addEventListener('pointermove', move, { signal });
  for (const type of [
    'pointerleave',
    'pointerup',
    'pointercancel',
    'lostpointercapture',
  ] as const) {
    canvas.addEventListener(
      type,
      (event) => {
        if (event.pointerId === pointer) end();
      },
      { signal },
    );
  }
  window.addEventListener('blur', reset, { signal });
  document.addEventListener('visibilitychange', reset, { signal });
  return {
    path,
    reset,
    destroy: () => {
      listeners.abort();
    },
  };
}
