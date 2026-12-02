import { expect, test } from '@playwright/test';
import { mon, openGame, continueGame, trackErrors } from './helpers';

// Regression: every story scene must actually draw pixels inside the dialogue frame.
for (const id of ['doctor', 'moon', 'sewer', 'office', 'stairs']) {
  test(`scene "${id}" is drawn`, async ({ page }) => {
    const errors = trackErrors(page);
    await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
    await continueGame(page);
    await page.evaluate((id) => { const r = (window as any).__rbr; void r.run(() => r.d.say('[teste]', undefined, `scene:${id}`)); }, id);
    const canvas = page.locator('.dlg-scene');
    await expect(canvas).toBeVisible();
    await page.waitForTimeout(300);
    const lit = await canvas.evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] + d[i + 1] + d[i + 2] > 30) n++;
      return n / (c.width * c.height);
    });
    expect(lit, 'share of visible pixels').toBeGreaterThan(0.3);
    errors.expectNoErrors();
  });
}

// Regression: when the screen shakes (Abissal appearing), only the scenery moves; the text stays still to be read.
test('the dialogue does not shake with the scenery', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
  await continueGame(page);
  await page.evaluate(() => { const r = (window as any).__rbr; r.d.tremor(true); void r.run(() => r.d.say('[O chão treme.]')); });
  await expect(page.locator('.stage.tremor')).toHaveCount(1);
  const dlg = page.locator('.dlg').first();
  await expect(dlg).toBeVisible();
  expect(await dlg.evaluate((el) => !!el.closest('.stage'))).toBe(false);
  const boxes: number[] = [];
  for (let i = 0; i < 5; i++) { boxes.push((await dlg.boundingBox())!.x); await page.waitForTimeout(37); }
  expect(new Set(boxes).size, 'the dialogue box never moves').toBe(1);
  await page.evaluate(() => (window as any).__rbr.d.tremor(false));
  errors.expectNoErrors();
});
