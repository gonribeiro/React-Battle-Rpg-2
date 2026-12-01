// Cloudflare Worker entry point of the ranking API.
import { googleVerifier, handle } from './handler';
import { D1Store, type D1Database } from './store';

interface Env {
  DB: D1Database;
  GOOGLE_CLIENT_ID: string;
  /** Comma-separated list of sites allowed to call the API (the game's address, localhost while developing). */
  ALLOWED_ORIGINS: string;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await handle(req, {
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
