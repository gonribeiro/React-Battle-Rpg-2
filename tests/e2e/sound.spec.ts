import { expect, test } from '@playwright/test';
import { continueGame, mon, openGame } from './helpers';

test('sound panel: "Som ligado/desligado" first, raising a volume unmutes', async ({ page }) => {
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
  await continueGame(page);
  await page.locator('.t-sound').click();
  const rows = page.locator('.panel.cfg .cfg-row');
  await expect(rows.nth(0)).toHaveText(/^Som\s*ligado$/);
  await expect(rows.nth(1)).toContainText('Música');
  await expect(rows.nth(2)).toContainText('Efeitos');

  // turn it off (row 0 is selected) → "Som desligado"
  await page.keyboard.press('KeyZ');
  await expect(rows.nth(0)).toHaveText(/^Som\s*desligado$/);

  // lowering the music keeps it off
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await expect(rows.nth(0)).toHaveText(/^Som\s*desligado$/);

  // raising the music turns it back on
  await page.keyboard.press('ArrowRight');
  await expect(rows.nth(0)).toHaveText(/^Som\s*ligado$/);
  expect(await page.evaluate(() => localStorage.getItem('rbr2.mute'))).toBe('0');
});
