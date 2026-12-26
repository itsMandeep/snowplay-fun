import { expect, test } from '@playwright/test';
import { wishGreetings } from '../../src/ui/lines';

test('the composer accepts up to 300 characters and sends with Enter', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const wish = page.getByRole('textbox', { name: 'Your wish' });
  const send = page.getByRole('button', { name: 'Send wish' });
  const blessing = page.locator('.toast');
  const toolbar = page.locator('.wish-actions');
  const buttonOrder = () =>
    toolbar
      .locator('button:visible')
      .evaluateAll((buttons) =>
        buttons
          .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
          .map((button) => button.getAttribute('aria-label')),
      );

  await wish.fill('   ');
  await expect(send).toBeHidden();
  expect(await buttonOrder()).toEqual(['Dictate your wish', 'Play a song']);
  await wish.fill('a'.repeat(300));
  await wish.press('End');
  await wish.press('b');
  await expect(wish).toHaveValue('a'.repeat(300));
  await expect(send).toBeVisible();
  expect(await buttonOrder()).toEqual(['Play a song', 'Dictate your wish', 'Send wish']);
  await wish.fill('More snowy mornings');
  await wish.press('Shift+Enter');
  await expect(wish).toHaveValue('More snowy mornings\n');
  await wish.press('Enter');
  await expect(wish).toBeEmpty();
  await expect(send).toBeHidden();
  await expect(blessing).toHaveClass(/shown/);
  const first = await blessing.innerText();
  expect(wishGreetings).toContain(first);
  await wish.fill('Another snowy morning');
  await wish.press('Enter');
  await expect(blessing).toHaveClass(/shown/);
  const second = await blessing.innerText();
  expect(wishGreetings).toContain(second);
  expect(second).not.toBe(first);

  await page.getByRole('button', { name: 'Reset snow' }).click();
  await expect(blessing).toBeEmpty();
});

test('dictation fills an editable draft and aborts on Escape', async ({ page }) => {
  await page.addInitScript(() => {
    class TestRecognition {
      onresult?: (event: { results: { transcript: string }[][] }) => void;
      onend?: () => void;
      start() {
        document.addEventListener('say-test-wish', this.respond);
      }
      respond = () => {
        document.removeEventListener('say-test-wish', this.respond);
        this.onresult?.({ results: [[{ transcript: 'I' }]] });
        this.onresult?.({ results: [[{ transcript: 'I think' }]] });
        this.onresult?.({ results: [[{ transcript: 'I think' }], [{ transcript: 'of peace' }]] });
        this.onresult?.({
          results: [[{ transcript: 'I think' }], [{ transcript: 'of peace and good health' }]],
        });
        this.onend?.();
      };
      abort() {
        document.removeEventListener('say-test-wish', this.respond);
        document.documentElement.dataset['dictationAborted'] = 'true';
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', { value: TestRecognition });
  });
  await page.goto('/?snow=ready');
  await page.getByRole('button', { name: 'Dictate your wish' }).click();
  await expect(page.getByRole('button', { name: 'Stop dictation' })).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new Event('say-test-wish')));
  const wish = page.getByRole('textbox', { name: 'Your wish' });
  await expect(wish).toHaveValue('I think of peace and good health');
  await wish.fill('Peace and good health for everyone');
  await page.getByRole('button', { name: 'Dictate your wish' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('data-dictation-aborted', 'true');
  await expect(wish).toHaveValue('Peace and good health for everyone');
  await page.getByRole('button', { name: 'Send wish' }).click();
  const blessing = page.locator('.toast');
  await expect(blessing).toHaveClass(/shown/);
  expect(wishGreetings).toContain(await blessing.innerText());
});

test('typing remains available when the speech API is missing', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['SpeechRecognition', 'webkitSpeechRecognition']) {
      Object.defineProperty(window, name, { value: undefined });
    }
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Dictate your wish' }).click();
  await expect(page.getByText('Voice is unavailable here. You can type your wish.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Your wish' }).fill('Time with family');
  await expect(page.getByRole('button', { name: 'Send wish' })).toBeEnabled();
});
