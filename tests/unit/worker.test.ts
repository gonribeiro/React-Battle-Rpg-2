// The Worker at rpg.shonenbrasil.com: /api/* goes to the ranking API, everything else is the game's files.
import { describe, expect, it } from 'vitest';
import worker from '../../server/src/index';

const fakeDb = {
  prepare: () => ({
    bind() { return this; },
    all: async () => ({ results: [] }),
    first: async () => null,
    run: async () => ({ meta: { last_row_id: 1 } }),
  }),
};
const env = {
  DB: fakeDb,
  ASSETS: { fetch: async (req: Request) => new Response(`asset ${new URL(req.url).pathname}`) },
  GOOGLE_CLIENT_ID: 'test',
  ALLOWED_ORIGINS: 'https://rpg.shonenbrasil.com',
};

describe('Worker routing', () => {
  it('the game (static files) for normal paths', async () => {
    expect(await (await worker.fetch(new Request('https://rpg.shonenbrasil.com/'), env as never)).text()).toBe('asset /');
    expect(await (await worker.fetch(new Request('https://rpg.shonenbrasil.com/img/monsters/abissal.webp'), env as never)).text()).toBe('asset /img/monsters/abissal.webp');
  });

  it('the ranking API under /api', async () => {
    const res = await worker.fetch(new Request('https://rpg.shonenbrasil.com/api/ranking', { headers: { origin: 'https://rpg.shonenbrasil.com' } }), env as never);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ entries: [] });
    expect(res.headers.get('access-control-allow-origin')).toBe('https://rpg.shonenbrasil.com');
    expect((await worker.fetch(new Request('https://rpg.shonenbrasil.com/api/scores', { method: 'POST', body: '{}' }), env as never)).status).toBe(401);
  });
});
