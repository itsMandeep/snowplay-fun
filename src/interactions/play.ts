import { play as p } from '../config/play';
import type { Playground } from '../physics/playground';
import { launch, type Sample, type Point } from './throw';

export function listenForPlay(
  canvas: HTMLCanvasElement,
  local: (a: Point) => Point,
  scale: () => number,
  game: Playground,
) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let active: number | undefined;
  /** Pressed on empty air. The hand grips as soon as it reaches snow. */
  let armed: number | undefined;
  const path: Sample[] = [];
  const point = (e: PointerEvent) => local({ x: e.clientX, y: e.clientY });
  const lift = (e: PointerEvent) => (e.pointerType === 'touch' ? p.touchLiftPx / scale() : 0);
  function sample(e: PointerEvent, a: Point) {
    const ms = e.timeStamp;
    // Retain the point just before the window, even after a long hold.
    while (path[1] && ms - path[1].ms > p.pauseMs + p.velocityMs) path.shift();
    path.push({ ...a, ms });
  }
  function track(e: PointerEvent) {
    const a = point(e);
    const last = path.at(-1);
    if (last && last.x === a.x && last.y === a.y) return;
    sample(e, a);
    game.move(a, lift(e));
  }
  function grip(e: PointerEvent) {
    const a = point(e);
    if (!game.press(a, e.pointerType === 'touch' ? p.grabTouchPx / scale() : p.grabPx, lift(e)))
      return false;
    armed = undefined;
    active = e.pointerId;
    path.length = 0;
    sample(e, a);
    canvas.style.cursor = 'grabbing';
    return true;
  }
  function cancel() {
    if (active !== undefined) game.release(0, 0, true);
    game.leave();
    active = armed = undefined;
    path.length = 0;
    canvas.style.cursor = '';
  }
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || active !== undefined || e.button !== 0) return;
      if (!grip(e)) armed = e.pointerId;
    },
    options,
  );
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!e.isPrimary || (active !== undefined && active !== e.pointerId)) return;
      if (e.clientX < 0 || e.clientY < 0 || e.clientX >= innerWidth || e.clientY >= innerHeight) {
        cancel();
        return;
      }
      const a = point(e);
      if (armed === e.pointerId) {
        // Not a ball: catching one in passing would break what the player built.
        if (game.overSnow(a) && grip(e)) return;
      }
      if (active !== undefined) {
        if (typeof e.getCoalescedEvents === 'function')
          for (const part of e.getCoalescedEvents()) track(part);
        track(e);
      } else {
        if (e.pointerType !== 'touch' && typeof e.getCoalescedEvents === 'function')
          for (const part of e.getCoalescedEvents()) game.move(point(part), 0);
        game.move(a, lift(e));
        canvas.style.cursor = game.hover(a, p.grabPx) ? 'grab' : '';
      }
    },
    options,
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      armed = undefined;
      if (e.pointerId !== active) return;
      const a = point(e);
      track(e);
      const { vx, vy } = launch(path, e.timeStamp);
      game.release(vx, vy);
      active = undefined;
      path.length = 0;
      canvas.style.cursor = game.hover(a, p.grabPx) ? 'grab' : '';
    },
    options,
  );
  for (const type of ['lostpointercapture', 'pointercancel', 'pointerleave'] as const) {
    canvas.addEventListener(
      type,
      (e) => {
        if (e.pointerId === active || (active === undefined && type === 'pointerleave')) cancel();
      },
      options,
    );
  }
  window.addEventListener('blur', cancel, options);
  document.addEventListener('visibilitychange', cancel, options);
  return {
    cancel,
    destroy() {
      cancel();
      controller.abort();
    },
  };
}
