// Shared helpers for the browser tests. The dev build exposes `window.__rbr` (game, d, run, S...).
import { expect, type Page } from '@playwright/test';

export interface SaveData {
  map: string; x: number; y: number; party: unknown[]; bag?: Record<string, number>; flags?: Record<string, unknown>;
  [k: string]: unknown;
}

export const mon = (sp: string, lv: number, extra: Record<string, unknown> = {}) => ({ sp, lv, xp: Math.floor(0.8 * lv ** 3), hp: 999, moves: ['tackle'], ...extra });

/** Collects page errors; call `expectNoErrors()` at the end of a test. */
export function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) errors.push(`${r.status()} ${r.url()}`); });
  return { expectNoErrors: () => expect(errors).toEqual([]) };
}

export const RANKING_API = 'http://ranking.test';
export interface Sent { body: { score: number; monster: string; ending: string }; auth: string | null }

/**
 * Fakes the ranking API (a list + every POST recorded in `sent`) and Google sign-in, so no real server or
 * account is ever used. `down` makes the API fail.
 */
export async function fakeServices(page: Page, opts: { down?: boolean; entries?: unknown[] } = {}) {
  const sent: Sent[] = [];
  await page.route(`${RANKING_API}/**`, async (route) => {
    const req = route.request();
    if (opts.down) return route.fulfill({ status: 503, body: '{}' });
    if (req.method() === 'POST') {
      const body = req.postDataJSON();
      sent.push({ body, auth: req.headers()['authorization'] ?? null });
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ position: 2, entry: { position: 2, name: 'Tiago', avatar: '', date: '', ...body } }) });
    }
    const mine = sent.map((x, i) => ({ position: 2 + i, name: 'Tiago', avatar: '', date: '', ...x.body }));
    const entries = opts.entries ?? [{ position: 1, name: 'Ana', avatar: '', score: 9000, monster: 'maremoto', ending: 'secret', date: '' }, ...mine];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ entries }) });
  });
  await page.route('https://www.googleapis.com/oauth2/v3/userinfo', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"given_name":"Tiago"}' }));
  await page.addInitScript(() => {
    (window as any).google = { accounts: { oauth2: { initTokenClient: (cfg: any) => ({ requestAccessToken: () => setTimeout(() => cfg.callback({ access_token: 'e2e-token', expires_in: 3600 }), 50) }) } } };
  });
  return sent;
}

/**
 * Opens the game with a given save (or none) and goes past "press to start".
 * By default the player is already signed in with (fake) Google; `signedIn: false` starts signed out.
 */
export async function openGame(page: Page, save?: SaveData, opts: { checkpoint?: boolean; signedIn?: boolean } = {}) {
  await page.goto('/');
  await page.evaluate((signedIn) => {
    sessionStorage.clear();
    if (signedIn) sessionStorage.setItem('rbr2.google', JSON.stringify({ token: 'e2e-token', expiresAt: Date.now() + 3600_000, name: 'Tiago' }));
  }, opts.signedIn !== false);
  await page.evaluate(([s, cp]) => {
    localStorage.clear();
    if (s) {
      const full = JSON.stringify({ v: 2, dir: 'up', bag: {}, flags: {}, rest: { map: 'riverbank', x: 3, y: 16, dir: 'up' }, time: 0, battles: 0, ...s });
      localStorage.setItem('rbr2.save', full);
      if (cp) localStorage.setItem('rbr2.checkpoint', full);
    }
  }, [save ?? null, !!opts.checkpoint] as const);
  await page.reload();
  await page.locator('.title-press').waitFor();
  await page.keyboard.press('KeyZ');
  await page.locator('.title-menu').waitFor();
}

/** Title options by name (without hints such as "(requer login Google)"). */
export const titleOptions = (page: Page) => page.locator('.title-menu button').evaluateAll((bs) => bs.map((b) => {
  const c = b.cloneNode(true) as HTMLElement;
  c.querySelectorAll('.title-hint').forEach((h) => h.remove());
  return c.textContent ?? '';
}));

/** Picks a title option by name. */
export async function chooseTitle(page: Page, name: string) {
  const opts = await titleOptions(page);
  const i = opts.indexOf(name);
  expect(i, `title option "${name}" in ${opts.join(', ')}`).toBeGreaterThanOrEqual(0);
  for (let k = 0; k < i; k++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('KeyZ');
}

/** Continues the saved game and waits for the map. */
export async function continueGame(page: Page) {
  await chooseTitle(page, 'Continuar');
  await page.locator('.overworld').waitFor();
  await page.waitForTimeout(300);
}

/** Presses Z until `done()` is true (or gives up after `max` presses). */
export async function advanceUntil(page: Page, done: () => Promise<boolean>, max = 300, delay = 120) {
  for (let i = 0; i < max; i++) {
    if (await done()) return true;
    await page.keyboard.press('KeyZ');
    await page.waitForTimeout(delay);
  }
  return done();
}

export const busy = (page: Page) => page.evaluate(() => (window as any).__rbr.game.busy > 0);
export const flag = (page: Page, k: string) => page.evaluate((k) => (window as any).__rbr.game.flag(k), k);
