import { test, expect } from '@playwright/test';
test('homepage snow can be scooped, interrupted, picked up and reset', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.goto('/?snow=ready');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  await page.mouse.move(650, 215);
  await page.mouse.down();
  await expect(canvas).toHaveCSS('cursor', 'grabbing');
  await page.mouse.move(500, 120);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(canvas).toHaveCSS('cursor', 'auto');
  await page.mouse.up();
  const reset = page.getByRole('button', { name: 'Reset snow' });
  await reset.focus();
  await page.keyboard.press('Enter');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(canvas).toHaveCSS('height', '844px');
  const send = (type: string) =>
    canvas.dispatchEvent(type, {
      clientX: 294,
      clientY: 335,
      pointerId: 5,
      pointerType: 'touch',
      isPrimary: true,
      button: 0,
    });
  await send('pointerdown');
  await expect(canvas).toHaveCSS('cursor', 'grabbing');
  await send('pointercancel');
  await expect(canvas).toHaveCSS('cursor', 'auto');
});

test('a delayed release carries the ball across open air', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.addInitScript(() => {
    const callbacks = new Map<number, FrameRequestCallback>();
    let id = 0;
    window.requestAnimationFrame = (fn) => {
      callbacks.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (key) => {
      callbacks.delete(key);
    };
    Object.assign(window, {
      frame(ms: number) {
        const queue = [...callbacks.values()];
        callbacks.clear();
        for (const fn of queue) fn(ms);
      },
    });
  });
  await page.goto('/?snow=ready');
  const canvas = page.locator('canvas');
  await canvas.waitFor({ state: 'attached' });
  const cursors = await canvas.evaluate((element) => {
    const { frame } = window as unknown as { frame: (time: number) => void };
    function send(type: string, x: number, y: number, ms: number) {
      const e = new PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerId: 2,
        isPrimary: true,
        pointerType: 'mouse',
        button: 0,
      });
      Object.defineProperty(e, 'timeStamp', { value: ms });
      element.dispatchEvent(e);
      return element.style.cursor;
    }
    frame(0);
    send('pointerdown', 347, 235, 0);
    send('pointermove', 309, 235, 90);
    frame(90);
    send('pointermove', 347, 120, 250);
    frame(170);
    frame(250);
    send('pointermove', 380, 120, 300);
    // The ball follows the hand from frame to frame.
    frame(300);
    frame(380);
    send('pointerup', 380, 120, 380);
    frame(465);
    return [send('pointermove', 380, 120, 400), send('pointermove', 441, 93, 420)];
  });
  expect(cursors).toEqual(['', 'grab']);
});

test('a sweep that starts in the air digs once it reaches the snow, above the panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1000, height: 600 });
  await page.goto('/?snow=ready');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();
  const panel = await page.locator('.stage .panel').boundingBox();
  if (!panel) throw new Error('Missing panel');
  await page.mouse.move(panel.x + panel.width + 30, panel.y - 20);
  await page.mouse.down();
  await expect(canvas).toHaveCSS('cursor', 'auto');
  await page.mouse.move(panel.x + panel.width - 60, panel.y - 10, { steps: 8 });
  await expect(canvas).toHaveCSS('cursor', 'grabbing');
  await page.mouse.up();
});

test('the plus menu brings a bus that drives, and sends it away', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?snow=ready');
  await expect(page.locator('canvas')).toBeVisible();
  const plus = page.getByRole('button', { name: 'Bring something' });
  await plus.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitemcheckbox')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(plus).toBeFocused();
  await plus.click();
  await page.getByRole('menuitemcheckbox', { name: 'Bus' }).click();
  // It lands first. Nobody has to get in.
  await expect(page.getByRole('button', { name: 'Go right' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Fly up' })).toBeHidden();
  await plus.click();
  const bus = page.getByRole('menuitemcheckbox', { name: 'Bus' });
  await expect(bus).toHaveAttribute('aria-checked', 'true');
  await bus.click();
  await expect(page.getByRole('button', { name: 'Go right' })).toBeHidden();
});

test('one button plays a song, and then changes it', async ({ page }) => {
  await page.addInitScript(() => {
    const songs: string[] = [];
    Object.assign(window, { songs });
    const play = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')?.value as (
      this: HTMLMediaElement,
    ) => Promise<void>;
    HTMLMediaElement.prototype.play = function () {
      songs.push(this.src);
      return play.call(this);
    };
  });
  await page.goto('/?snow=ready');
  await page.getByRole('button', { name: 'Play a song' }).click();
  await page.getByRole('button', { name: 'Change song' }).click();
  await expect(page.getByRole('button', { name: 'Change song' })).toBeVisible();
  const songs = await page.evaluate(() => (window as unknown as { songs: string[] }).songs);
  expect(songs).toHaveLength(2);
  expect(songs[0]).not.toBe(songs[1]);
});
