import { expect, test } from '@playwright/test';

test('the production build starts without errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });

  await page.goto('/?snow=ready');

  await expect(page).toHaveTitle(/^Snowplay/);
  const sky = page.getByRole('img', { name: /winter night/ });
  const resolution = await page.evaluate(() => Math.min(window.devicePixelRatio, 2));
  await expect(sky).toBeVisible();
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [2560, 1440],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(sky).toHaveAttribute('width', String(width * resolution));
    await expect(sky).toHaveAttribute('height', String(height * resolution));
    expect(await sky.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ]),
    ).toEqual([width, height]);
  }
  expect(problems).toEqual([]);
});

test.describe('high density', () => {
  test.use({ deviceScaleFactor: 3, viewport: { width: 390, height: 844 } });
  test('caps the backing buffer at twice the CSS size', async ({ page }) => {
    await page.goto('/?snow=ready');
    const canvas = page.locator('canvas');
    await expect(canvas).toHaveAttribute('width', '780');
    await expect(canvas).toHaveAttribute('height', '1688');
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
  });
});

// Chrome emulation changes the density without telling the page, so this test sends the event itself.
test('redraws at each new density when only the density changes', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 650 });
  await page.addInitScript(() => {
    let density = 1;
    const live = new Set<MediaQueryList>();
    Object.defineProperty(window, 'devicePixelRatio', { get: () => density });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (media) => {
      const query = original(media);
      if (!media.includes('resolution')) return query;
      const add = query.addEventListener.bind(query);
      const remove = query.removeEventListener.bind(query);
      query.addEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
        live.add(query);
        add(type, listener);
      };
      query.removeEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
        live.delete(query);
        remove(type, listener);
      };
      return query;
    };
    Object.assign(window, {
      changeDensity(next: number) {
        density = next;
        for (const query of [...live]) query.dispatchEvent(new Event('change'));
        return [...live].map((query) => query.media);
      },
    });
  });
  await page.goto('/?snow=ready');
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveAttribute('width', '1000');

  for (const [density, width, height] of [
    [2, 2000, 1300],
    [1, 1000, 650],
    [3, 2000, 1300],
  ] as const) {
    const watched = await page.evaluate(
      (next) =>
        (window as unknown as { changeDensity(next: number): string[] }).changeDensity(next),
      density,
    );
    expect(watched).toEqual([`(resolution: ${density}dppx)`]);
    await expect(canvas).toHaveAttribute('width', String(width));
    await expect(canvas).toHaveAttribute('height', String(height));
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 1000, height: 650 });
  }
});

test('explains how to recover without WebGL', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGLRenderingContext', { value: undefined }),
  );
  await page.goto('/?snow=ready');
  await expect(page.getByRole('status')).toContainText('needs WebGL');
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('one loop requests one frame at a time and stops while hidden', async ({ page }) => {
  await page.goto('/?snow=ready');
  await expect(page.locator('canvas')).toBeVisible();
  const counts = await page.evaluate(async () => {
    const original = window.requestAnimationFrame.bind(window);
    const frames = async (count: number) => {
      for (let i = 0; i < count; i++) await new Promise((resolve) => original(resolve));
    };
    let requests = 0;
    window.requestAnimationFrame = (callback) => {
      requests++;
      return original(callback);
    };
    const during = async (hidden: boolean) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
      document.dispatchEvent(new Event('visibilitychange'));
      await frames(2);
      requests = 0;
      await frames(10);
      return requests;
    };
    return { visible: await during(false), hidden: await during(true), back: await during(false) };
  });
  expect(counts).toEqual({ visible: 10, hidden: 0, back: 10 });
});

test('reduced motion shows clearly less snow', async ({ page }) => {
  // The production build takes its seed from the clock. A fixed one makes this repeatable.
  await page.addInitScript(() => (Date.now = () => 1));
  const snowPixels = async () => {
    await page.goto('/?snow=ready');
    await expect(page.locator('canvas')).toBeVisible();
    return page.evaluate(async () => {
      // Runs after the game loop in the same frame, while the drawing can still be read.
      for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
      const source = document.querySelector('canvas');
      const context = document.createElement('canvas').getContext('2d');
      if (!source || !context) throw new Error('No canvas to read');
      context.canvas.width = source.width;
      context.canvas.height = source.height;
      context.drawImage(source, 0, 0);
      // Count airborne flakes only, above the stage.
      const { data } = context.getImageData(0, 0, source.width, Math.floor(source.height * 0.25));
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 0) > 60) count++;
      return count;
    });
  };
  const normal = await snowPixels();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const reduced = await snowPixels();
  expect(reduced).toBeGreaterThan(0);
  expect(reduced).toBeLessThan(normal * 0.75);
});
