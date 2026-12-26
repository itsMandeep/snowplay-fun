import type { RideKind } from '../config/rides';
import type { Way } from '../creations/ride';

const keys: Partial<Record<string, readonly [x: Way, y: Way]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The ride follows the arrow keys, or the buttons while they are held down. */
export function mountWheel(wheel: HTMLElement, drive: (x: Way, y: Way) => void) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const down = new Set<string>();
  let shown: RideKind | undefined;
  function steer() {
    let [x, y]: [Way, Way] = [0, 0];
    // The latest key wins on each axis.
    for (const key of down) {
      const [dx, dy] = keys[key] ?? [0, 0];
      if (dx) x = dx;
      if (dy) y = dy;
    }
    drive(x, y);
  }
  function release(key?: string) {
    if (key) down.delete(key);
    else down.clear();
    steer();
  }
  window.addEventListener(
    'keydown',
    (event) => {
      if (!keys[event.key] || event.metaKey || event.altKey || event.ctrlKey) return;
      if (event.target instanceof HTMLTextAreaElement) return;
      if (!shown || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      down.add(event.key);
      steer();
    },
    { signal },
  );
  window.addEventListener(
    'keyup',
    (event) => {
      if (down.has(event.key)) release(event.key);
    },
    { signal },
  );
  window.addEventListener(
    'blur',
    () => {
      release();
    },
    { signal },
  );
  for (const button of wheel.querySelectorAll('button')) {
    const key = button.dataset.key ?? '';
    const press = () => {
      down.add(key);
      steer();
    };
    button.addEventListener(
      'pointerdown',
      (event) => {
        if (event.isTrusted) button.setPointerCapture(event.pointerId);
        press();
      },
      { signal },
    );
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur'])
      button.addEventListener(
        type,
        () => {
          release(key);
        },
        { signal },
      );
    button.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Enter' || event.key === ' ') press();
      },
      { signal },
    );
  }
  return {
    show: (kind: RideKind | undefined) => {
      if (kind === shown) return;
      shown = kind;
      wheel.hidden = !kind;
      wheel.dataset.ride = kind ?? '';
      if (!kind) release();
    },
    destroy: () => {
      listeners.abort();
    },
  };
}
