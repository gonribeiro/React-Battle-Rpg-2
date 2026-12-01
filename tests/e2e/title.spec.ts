import { expect, test } from '@playwright/test';
import { mon, openGame, titleOptions, chooseTitle, trackErrors } from './helpers';

test('title without a save: no "Continuar" and no "Sair"', async ({ page }) => {
  const errors = trackErrors(page);
  await openGame(page);
  expect(await titleOptions(page)).toEqual(['Novo jogo', 'Classificação', 'Como jogar', 'GitHub', 'Shonen Brasil']);
  errors.expectNoErrors();
});

test('title with a save offers "Continuar" first', async ({ page }) => {
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
  expect((await titleOptions(page))[0]).toBe('Continuar');
});

test('"Como jogar" opens and closes', async ({ page }) => {
  await openGame(page);
  await chooseTitle(page, 'Como jogar');
  await expect(page.locator('.panel')).toContainText('Mochila');
  await page.keyboard.press('KeyX');
  await expect(page.locator('.title-menu')).toBeVisible();
});

test('"Novo jogo" over an existing save asks for confirmation', async ({ page }) => {
  await openGame(page, { map: 'riverbank', x: 3, y: 16, party: [mon('marolinho', 5)], flags: { intro: true } });
  await chooseTitle(page, 'Novo jogo');
  await expect(page.locator('.title-menu p')).toHaveText('Começar de novo apaga o jogo salvo. Continuar?');
  expect(await titleOptions(page)).toEqual(['Sim, novo jogo', 'Não']);
  await expect(page.locator('.title-menu button.sel')).toHaveText('Não'); // safe default
  await page.keyboard.press('KeyZ');
  expect((await titleOptions(page))[0]).toBe('Continuar');
});
