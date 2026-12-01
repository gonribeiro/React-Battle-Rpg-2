import { expect, test } from '@playwright/test';
import { advanceUntil, busy, continueGame, fakeServices, flag, mon, openGame, trackErrors } from './helpers';


test('chase: the metal door breaks the flashlight, plays the chase song and blocks the way', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page, { map: 'basement', x: 11, y: 13, dir: 'down', party: [mon('marolinho', 20)], flags: { intro: true, b1: true, b2: true, b3: true, b4: true, flashlight: true, batteries: true, factory_doc: true, went_down: true, seen_monsters: true } });
  await continueGame(page);
  await page.keyboard.press('KeyZ');
  await advanceUntil(page, async () => !(await busy(page)), 60, 200);
  expect(await flag(page, 'chase')).toBe(true);
  expect(await flag(page, 'flashlight_broken')).toBe(true);
  expect(await page.evaluate(() => (window as any).__rbr.currentSong())).toBe('chase');
  errors.expectNoErrors();
});

// The three endings, starting from an OLD (Portuguese) save: also checks save migration in the browser.
const oldSave = (party: unknown[]) => ({ map: 'fabrica', x: 24, y: 16, dir: 'left', party, bag: { cura: 1 }, flags: { intro: true, b1: true, b2: true, b4: true, perseguicao: true, pendente: 'abissal' }, rest: { map: 'margem', x: 3, y: 16, dir: 'up' } });

for (const [name, party, labareda, card] of [
  ['secret', [{ sp: 'marolinho', lv: 40, xp: 51200, hp: 400, moves: ['tsunami'] }], null, 'Parabéns!'],
  ['good', [{ sp: 'marolinho', lv: 3, xp: 21, hp: 1, moves: ['investida'] }], 'win', 'Parabéns!'],
  ['bad', [{ sp: 'marolinho', lv: 3, xp: 21, hp: 1, moves: ['investida'] }], 'lose', 'FIM DE JOGO'],
] as const) {
  test(`${name} ending deletes the save and returns to the title`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    const sent = await fakeServices(page);
    await openGame(page, oldSave(party as unknown as unknown[]) as never, { checkpoint: true });
    await page.keyboard.press('KeyZ');
    let lastCard = '';
    const reached = await advanceUntil(page, async () => {
      await page.evaluate((mode) => {
        const w = window as any;
        if (!mode || w.__forced || document.querySelector('.battle .hud-p b')?.textContent !== 'Labareda') return;
        w.__forced = true;
        const a = w.__rbr.SPECIES.abissal;
        a.base = mode === 'lose' ? { ...a.base, def: 999, atk: 99 } : { ...a.base, def: 0, atk: 0, hp: 1 };
      }, labareda);
      const c = await page.locator('.card h2').textContent({ timeout: 50 }).catch(() => null);
      if (c) lastCard = c;
      return page.locator('.title').isVisible();
    }, 600, 150);
    expect(reached).toBe(true);
    expect(lastCard).toBe(card);
    // every finished playthrough is registered automatically (the player is signed in)
    expect(sent.map((x) => x.body.ending)).toEqual([name]);
    expect(sent[0].body.score).toBeGreaterThanOrEqual(name === 'secret' ? 1000 : 0);
    expect(sent[0].auth).toBe('Bearer e2e-token');
    expect(await page.evaluate(() => !localStorage.getItem('rbr2.save') && !localStorage.getItem('rbr2.checkpoint'))).toBe(true);
    errors.expectNoErrors();
  });
}
