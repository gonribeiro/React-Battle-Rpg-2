import { expect, test } from '@playwright/test';
import { continueGame, mon, openGame } from './helpers';

// Everything the player reads or taps must sit above the on-screen controls, on every screen shape.
for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['phone upright', { width: 390, height: 844 }],
  ['phone landscape', { width: 844, height: 390 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name !== 'desktop' });

    test('dialogue does not overlap the controls and nothing overflows', async ({ page }) => {
      await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
      await continueGame(page);
      await page.evaluate(() => { const r = (window as any).__rbr; void r.run(() => r.d.say('[Uma fala de teste bem longa para ocupar a caixa de diálogo inteira e conferir o layout.]')); });
      const dlg = await page.locator('.dlg').boundingBox();
      expect(dlg).not.toBeNull();
      for (const sel of ['.dpad', '.ab']) {
        const box = await page.locator(sel).first().boundingBox();
        if (!box) continue;
        const overlap = !(dlg!.x + dlg!.width <= box.x || box.x + box.width <= dlg!.x || dlg!.y + dlg!.height <= box.y || box.y + box.height <= dlg!.y);
        expect(overlap, `${sel} overlaps the dialogue`).toBe(false);
      }
      // end-of-game score screen: its buttons must be tappable (not under the controls)
      await page.evaluate(() => { const r = (window as any).__rbr; void r.run(() => r.d.scoreScreen({ score: 1234, monster: 'marolinho', ending: 'good' })); });
      for (const b of await page.locator('.score-options button').all()) {
        const box = (await b.boundingBox())!;
        const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.textContent ?? '', [box.x + box.width / 2, box.y + box.height / 2]);
        expect(hit, 'score button covered by another element').toBe(await b.textContent());
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
      await page.screenshot({ path: `test-results/layout-${name.replace(' ', '-')}.png` });
    });
  });
}
