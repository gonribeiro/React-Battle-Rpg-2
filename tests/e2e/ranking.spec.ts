import { expect, test } from '@playwright/test';
import { advanceUntil, chooseTitle, fakeServices, mon, openGame, titleOptions, trackErrors } from './helpers';

const save = { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } };

test('"Classificação" comes right after "Novo jogo" and can be seen without signing in', async ({ page }) => {
  const errors = trackErrors(page);
  await fakeServices(page, { entries: [
    { position: 1, name: 'Ana', avatar: '', score: 2650, monster: 'maremoto', ending: 'secret', date: '' },
    { position: 2, name: 'Bia', avatar: '', score: 850, monster: 'faiscal', ending: 'good', date: '' },
  ] });
  await openGame(page, undefined, { signedIn: false });
  expect((await titleOptions(page)).slice(0, 2)).toEqual(['Novo jogo', 'Classificação']);
  await chooseTitle(page, 'Classificação');
  await expect(page.locator('.ranking-row')).toHaveCount(2);
  await expect(page.locator('.ranking-row').first()).toContainText('Ana');
  await expect(page.locator('.ranking-row').first()).toContainText('2650');
  await expect(page.locator('.ranking-row').first()).toContainText('Final secreto');
  await page.keyboard.press('KeyX');
  await expect(page.locator('.title-menu')).toBeVisible();
  errors.expectNoErrors();
});

test('ranking unavailable shows a friendly message', async ({ page }) => {
  await fakeServices(page, { down: true });
  await openGame(page);
  await chooseTitle(page, 'Classificação');
  await expect(page.locator('.panel.ranking')).toContainText('Classificação indisponível no momento.');
});

test('playing requires signing in with Google: "Novo jogo" asks first, then starts', async ({ page }) => {
  await fakeServices(page);
  await openGame(page, undefined, { signedIn: false });
  await expect(page.locator('.title-menu button').first()).toHaveText('Novo jogo (requer login Google)');
  await chooseTitle(page, 'Novo jogo');
  await expect(page.locator('.title-menu p').first()).toContainText('Para jogar, entre com a sua conta Google');
  expect(await titleOptions(page)).toEqual(['Entrar com Google', 'Voltar']);
  // "Voltar" goes back without playing
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('KeyZ');
  await expect.poll(() => titleOptions(page)).toContain('Novo jogo');
  // sign in → the new game starts
  await chooseTitle(page, 'Novo jogo');
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.title')).toBeHidden({ timeout: 10_000 });
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('rbr2.google')!).name)).toBe('Tiago');
});

test('"Continuar" also asks for the sign-in; afterwards the title shows who is playing', async ({ page }) => {
  await fakeServices(page);
  await openGame(page, save, { signedIn: false });
  await chooseTitle(page, 'Continuar');
  await page.keyboard.press('KeyZ'); // Entrar com Google
  await expect(page.locator('.overworld')).toBeVisible();
  await page.evaluate(() => (window as any).__rbr.game.newGame());
  await page.reload();
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.title-user')).toHaveText('Conectado como Tiago');
  await expect(page.getByRole('button', { name: /^Novo jogo/ })).toHaveText('Novo jogo'); // signed in: no hint
});

test('end of the game: the score is registered automatically and the position shown', async ({ page }) => {
  const sent = await fakeServices(page);
  await openGame(page, save);
  await chooseTitle(page, 'Continuar');
  await page.locator('.overworld').waitFor();
  await page.evaluate(() => { const r = (window as any).__rbr; void r.run(() => r.d.scoreScreen({ score: 2650, monster: 'maremoto', ending: 'secret' })); });
  await expect(page.locator('.panel.ranking h3')).toHaveText('Você ficou em 2º lugar!');
  await expect(page.locator('.ranking-row.me')).toContainText('Tiago');
  expect(sent).toEqual([{ body: { score: 2650, monster: 'maremoto', ending: 'secret' }, auth: 'Bearer e2e-token' }]);
  await expect(page.getByRole('button', { name: 'Não enviar' })).toHaveCount(0);
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.panel.ranking')).toBeHidden();
});

test('sign-in expired during a long playthrough: one click renews it and registers', async ({ page }) => {
  const sent = await fakeServices(page);
  await openGame(page, save);
  await chooseTitle(page, 'Continuar');
  await page.locator('.overworld').waitFor();
  await page.evaluate(() => {
    sessionStorage.setItem('rbr2.google', JSON.stringify({ token: 'old', expiresAt: Date.now() - 1, name: 'Tiago' }));
    const r = (window as any).__rbr; void r.run(() => r.d.scoreScreen({ score: 900, monster: 'marolinho', ending: 'bad' }));
  });
  await expect(page.locator('.score-options button.sel')).toHaveText('Registrar pontuação');
  expect(sent).toHaveLength(0);
  await page.keyboard.press('KeyZ');
  await expect(page.locator('.panel.ranking h3')).toHaveText('Você ficou em 2º lugar!');
  expect(sent.map((x) => x.auth)).toEqual(['Bearer e2e-token']);
});

test('server failure at the end: retry, or continue without registering', async ({ page }) => {
  await fakeServices(page, { down: true });
  await openGame(page, save);
  await chooseTitle(page, 'Continuar');
  await page.locator('.overworld').waitFor();
  await page.evaluate(() => { const r = (window as any).__rbr; void r.run(async () => { await r.d.scoreScreen({ score: 900, monster: 'marolinho', ending: 'bad' }); (window as any).__left = true; }); });
  await expect(page.locator('.score-box')).toContainText('Não foi possível registrar a pontuação agora.');
  expect(await page.locator('.score-options button').allTextContents()).toEqual(['Tentar de novo', 'Continuar sem registrar']);
  await page.getByRole('button', { name: 'Continuar sem registrar' }).click();
  expect(await advanceUntil(page, () => page.evaluate(() => !!(window as any).__left), 5)).toBe(true);
});
