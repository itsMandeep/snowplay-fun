import { expect, test } from '@playwright/test';

test('mouse and touch disturb the same snow and cancellation breaks the path', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.addInitScript(() => {
    Date.now = () => 1;
    const frames = new Map<number, FrameRequestCallback>();
    let id = 0;
    window.requestAnimationFrame = (fn) => {
      frames.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (key) => {
      frames.delete(key);
    };
    Object.assign(window, {
      frame(time: number) {
        const callbacks = [...frames.values()];
        frames.clear();
        for (const callback of callbacks) callback(time);
      },
    });
  });
  async function sample(kind: 'still' | 'mouse' | 'touch' | 'scaled' | 'cancel') {
    await page.goto('/?snow=ready');
    const canvas = page.locator('canvas');
    await canvas.waitFor({ state: 'attached' });
    return canvas.evaluate((element, kind) => {
      const frame = (window as unknown as { frame: (time: number) => void }).frame;
      const scaled = kind === 'scaled';
      if (scaled) {
        element.style.transformOrigin = '0 0';
        element.style.transform = 'translate(40px, 20px) scale(0.5)';
      }
      frame(0);
      const send = (type: string, x: number) => {
        element.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 2,
            pointerType: kind === 'mouse' ? 'mouse' : 'touch',
            isPrimary: true,
            clientX: scaled ? 40 + x / 2 : x,
            clientY: scaled ? 65 : 90,
          }),
        );
      };
      if (kind !== 'still') {
        send(kind === 'mouse' ? 'pointermove' : 'pointerdown', 50);
        if (kind === 'cancel') send('pointercancel', 50);
        send('pointermove', 750);
      }
      frame(100);
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('Missing canvas');
      context.canvas.width = 800;
      context.canvas.height = 600;
      context.fillStyle = '#171717';
      context.fillRect(0, 0, 800, 600);
      context.drawImage(element as HTMLCanvasElement, 0, 0, 800, 600);
      const pixels = context.getImageData(0, 0, 800, 150).data;
      // Follow the right edge of each occupied row. Antialiasing can change
      // the number of bright pixels in a flake when it moves by a fraction of a pixel.
      const edges = new Array<number>(150).fill(-1);
      for (let i = 0; i < pixels.length; i += 4) {
        if ((pixels[i] ?? 0) > 60) edges[Math.floor(i / 3200)] = (i / 4) % 800;
      }
      return edges;
    }, kind);
  }
  const still = await sample('still');
  expect(await sample('cancel')).toEqual(still);
  const mouse = await sample('mouse');
  const shifts = mouse.flatMap((edge, index) => {
    const before = still[index] ?? -1;
    return edge < 0 || before < 0 ? [] : [edge - before];
  });
  expect(shifts.filter((dx) => dx > 2).length).toBeGreaterThan(5);
  expect(shifts.filter((dx) => dx < -1)).toHaveLength(0);
  expect(await sample('touch')).toEqual(mouse);
  expect(await sample('scaled')).toEqual(mouse);
});
