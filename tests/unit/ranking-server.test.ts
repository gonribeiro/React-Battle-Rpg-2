// Ranking API (server/): runs the real handler against an in-memory store and a fake Google check.
import { beforeEach, describe, expect, it } from 'vitest';
import { googleVerifier, handle, SUBMIT_COOLDOWN_MS, validateSubmission, type Deps, type GoogleUser } from '../../server/src/handler';
import type { ScoreRow, Store } from '../../server/src/store';
import { maxPossibleScore } from '../../src/game/score';

class MemoryStore implements Store {
  rows: ScoreRow[] = [];
  async insert(r: Omit<ScoreRow, 'id'>) { const id = this.rows.length + 1; this.rows.push({ id, ...r }); return id; }
  private sorted() { return [...this.rows].sort((a, b) => b.score - a.score || a.id - b.id); }
  async top(limit: number) { return this.sorted().slice(0, limit); }
  async positionOf(id: number) { return this.sorted().findIndex((r) => r.id === id) + 1; }
  async lastSubmissionAt(sub: string) { return this.rows.filter((r) => r.googleSub === sub).map((r) => r.createdAt).sort().at(-1) ?? null; }
}

const USERS: Record<string, GoogleUser> = {
  'token-ana': { sub: 'g-ana', name: 'Ana', picture: 'https://lh3.googleusercontent.com/a/ana' },
  'token-bia': { sub: 'g-bia', name: 'Bia', picture: 'https://evil.example.com/x.png' },
};
const ORIGIN = 'http://localhost:5180';
let store: MemoryStore;
let clock: number;
let deps: Deps;

beforeEach(() => {
  store = new MemoryStore();
  clock = Date.parse('2026-12-01T12:00:00Z');
  deps = { store, verifyGoogle: async (t) => USERS[t] ?? null, allowedOrigins: [ORIGIN], now: () => new Date(clock) };
});

const post = (body: unknown, token?: string) => handle(new Request('https://api/scores', {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', origin: ORIGIN, ...(token ? { authorization: `Bearer ${token}` } : {}) },
}), deps);
const get = (q = '') => handle(new Request(`https://api/ranking${q}`, { headers: { origin: ORIGIN } }), deps);
const send = async (token: string, score: number, ending = 'good', monster = 'marolinho') => {
  const r = await post({ score, monster, ending }, token);
  clock += SUBMIT_COOLDOWN_MS + 1;
  return r;
};

describe('POST /scores', () => {
  it('requires a valid Google sign-in', async () => {
    expect((await post({ score: 10, monster: 'marolinho', ending: 'bad' })).status).toBe(401);
    expect((await post({ score: 10, monster: 'marolinho', ending: 'bad' }, 'forged')).status).toBe(401);
    expect(store.rows).toHaveLength(0);
  });

  it('saves the score with the Google name and photo and returns the position', async () => {
    await send('token-ana', 900);
    const r = await send('token-bia', 1500);
    expect(r.status).toBe(201);
    const body = await r.json() as { position: number; entry: Record<string, unknown> };
    expect(body.position).toBe(1);
    expect(body.entry).toMatchObject({ name: 'Bia', score: 1500, monster: 'marolinho', ending: 'good' });
    expect(body.entry).not.toHaveProperty('googleSub');
    expect(store.rows[1].avatar, 'photos only from Google').toBe('');
    expect(store.rows[0].avatar).toBe('https://lh3.googleusercontent.com/a/ana');
  });

  it('rejects impossible or malformed scores', async () => {
    for (const body of [
      { score: -1, monster: 'marolinho', ending: 'bad' },
      { score: 1.5, monster: 'marolinho', ending: 'bad' },
      { score: maxPossibleScore() + 1, monster: 'marolinho', ending: 'secret' },
      { score: maxPossibleScore(), monster: 'marolinho', ending: 'good' }, // only the secret ending reaches the max
      { score: 500, monster: 'marolinho', ending: 'secret' }, // secret always has the +1000 bonus
      { score: 100, monster: 'pikachu', ending: 'bad' },
      { score: 100, monster: 'marolinho', ending: 'victory' },
    ]) {
      expect((await post(body, 'token-ana')).status, JSON.stringify(body)).toBe(400);
    }
    expect(validateSubmission({ score: maxPossibleScore(), monster: 'maremoto', ending: 'secret' })).toBeNull();
  });

  it('every playthrough is a new entry, but not twice within the cooldown', async () => {
    expect((await post({ score: 100, monster: 'marolinho', ending: 'bad' }, 'token-ana')).status).toBe(201);
    expect((await post({ score: 200, monster: 'marolinho', ending: 'bad' }, 'token-ana')).status).toBe(429);
    clock += SUBMIT_COOLDOWN_MS + 1;
    expect((await post({ score: 200, monster: 'marolinho', ending: 'bad' }, 'token-ana')).status).toBe(201);
    expect(store.rows).toHaveLength(2);
  });
});

describe('GET /ranking', () => {
  it('best first, ties in the order they were sent, without Google ids', async () => {
    await send('token-ana', 900);
    await send('token-bia', 1500);
    await send('token-ana', 900, 'bad');
    const body = await (await get()).json() as { entries: Record<string, unknown>[] };
    expect(body.entries.map((e) => [e.position, e.name, e.score, e.ending])).toEqual([[1, 'Bia', 1500, 'good'], [2, 'Ana', 900, 'good'], [3, 'Ana', 900, 'bad']]);
    expect(JSON.stringify(body)).not.toContain('g-ana');
  });

  it('limit between 1 and 100', async () => {
    for (let i = 0; i < 3; i++) await send('token-ana', 100 * i);
    expect(((await (await get('?limit=2')).json()) as { entries: unknown[] }).entries).toHaveLength(2);
    expect(((await (await get('?limit=0')).json()) as { entries: unknown[] }).entries).toHaveLength(3);
  });
});

describe('CORS and routes', () => {
  it('only the game sites can call the API from the browser', async () => {
    expect((await get()).headers.get('access-control-allow-origin')).toBe(ORIGIN);
    const other = await handle(new Request('https://api/ranking', { headers: { origin: 'https://other.site' } }), deps);
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
    const pre = await handle(new Request('https://api/scores', { method: 'OPTIONS', headers: { origin: ORIGIN } }), deps);
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-headers')).toContain('authorization');
  });

  it('unknown routes are 404', async () => {
    expect((await handle(new Request('https://api/admin'), deps)).status).toBe(404);
  });
});

describe('googleVerifier', () => {
  const fakeFetch = (tokenInfo: Record<string, unknown>, userInfo: Record<string, unknown>, ok = true) =>
    (async (url: string) => new Response(JSON.stringify(String(url).includes('tokeninfo') ? tokenInfo : userInfo), { status: ok ? 200 : 400 })) as unknown as typeof fetch;

  it('accepts a token issued to our app', async () => {
    const v = googleVerifier('my-app', fakeFetch({ aud: 'my-app', sub: '1' }, { sub: '1', name: 'Ana', picture: 'p' }));
    expect(await v('t')).toEqual({ sub: '1', name: 'Ana', picture: 'p' });
  });

  it('rejects tokens from other apps, mismatched accounts or invalid tokens', async () => {
    expect(await googleVerifier('my-app', fakeFetch({ aud: 'other-app', sub: '1' }, { sub: '1' }))('t')).toBeNull();
    expect(await googleVerifier('my-app', fakeFetch({ aud: 'my-app', sub: '1' }, { sub: '2' }))('t')).toBeNull();
    expect(await googleVerifier('my-app', fakeFetch({}, {}, false))('t')).toBeNull();
  });
});
