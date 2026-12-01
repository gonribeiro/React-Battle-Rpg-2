import { expect, test } from '@playwright/test';
import { advanceUntil, busy, chooseTitle, openGame, trackErrors } from './helpers';

test('new game: intro, starter confirmation, riverbank, bag and manual save', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page);
  await chooseTitle(page, 'Novo jogo');
  expect(await advanceUntil(page, () => page.locator('.starter').isVisible())).toBe(true);
  // choose the second starter (Faiscal) and confirm
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.st-conf')).toBeVisible();
  await page.keyboard.press('KeyZ');
  await advanceUntil(page, async () => !(await busy(page)) && await page.locator('.overworld').isVisible());
  const s = await page.evaluate(() => (window as any).__rbr.game.s);
  expect(s.map).toBe('riverbank');
  expect(s.party.map((m: { sp: string }) => m.sp)).toEqual(['faiscal']);

  // bag: two columns, with only "Monstrinho" (one monster)
  await page.keyboard.press('Escape');
  await expect(page.locator('.bag-cols')).toBeVisible();
  expect(await page.locator('.bag-col').first().locator('button').allTextContents()).toEqual(['Monstrinho', 'Itens', 'Diário', 'Salvar', 'Fechar']);
  await expect(page.locator('.bag-right')).toContainText('Voltar à tela inicial');

  // Salvar → confirm → "Salvo" tag next to the button
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.panel')).toContainText('Salvar o jogo?');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.tag-saved')).toBeVisible();
  errors.expectNoErrors();
});
