import { expect, test } from '@playwright/test';
import { advanceUntil, continueGame, mon, openGame, trackErrors } from './helpers';

test('a battle shows background, type and HUD, and can be won', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 30, { moves: ['tsunami'] })], flags: { intro: true } });
  await continueGame(page);
  await page.evaluate(() => { const r = (window as any).__rbr; void r.run(async () => { (window as any).__res = await r.d.battle({ enemies: [{ sp: 'esgotinho', lv: 2 }], canFlee: true }); }); });
  await expect(page.locator('.battle')).toBeVisible();
  await expect(page.locator('.b-bg')).toBeVisible();
  await expect(page.locator('.type-badge').first()).toBeVisible();
  expect(await page.evaluate(() => (window as any).__rbr.currentSong())).toBe('battle');
  await advanceUntil(page, async () => !(await page.locator('.battle').isVisible()), 120, 200);
  expect(await page.evaluate(() => (window as any).__res.outcome)).toBe('win');
  errors.expectNoErrors();
});

test('B in the battle menu goes to "Fugir", which asks for confirmation', async ({ page }) => {
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 30)], flags: { intro: true } });
  await continueGame(page);
  await page.evaluate(() => { const r = (window as any).__rbr; void r.run(() => r.d.battle({ enemies: [{ sp: 'esgotinho', lv: 2 }], canFlee: true, firstStrike: true })); });
  await advanceUntil(page, () => page.locator('.b-menu').isVisible(), 40, 200);
  await page.keyboard.press('KeyX');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.battle')).toContainText('Tem certeza que quer fugir?');
});
