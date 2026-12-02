// Cloudflare Worker entry point: /api/* is the ranking API; everything else is the game (static files).
import { googleVerifier, handle } from './handler';
import { D1Store, type D1Database } from './store';

interface Env {
  DB: D1Database;
  ASSETS: { fetch(req: Request): Promise<Response> };
  GOOGLE_CLIENT_ID: string;
  /** Comma-separated list of sites allowed to call the API (the game's address, localhost while developing). */
  ALLOWED_ORIGINS: string;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    url.pathname = url.pathname.slice('/api'.length);
    try {
      return await handle(new Request(url, req), {
        store: new D1Store(env.DB),
        verifyGoogle: googleVerifier(env.GOOGLE_CLIENT_ID),
        allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
      });
    } catch (e) {
      console.error(e);
      return new Response(JSON.stringify({ error: 'server error' }), { status: 500, headers: { 'content-type': 'application/json' } });
    }
  },
};
