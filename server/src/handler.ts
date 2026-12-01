// Ranking API: GET /ranking and POST /scores (Google sign-in required to send).
import { SPECIES } from '../../src/game/data';
import { maxPossibleScore, SCORE } from '../../src/game/score';
import type { Ending, ScoreRow, Store } from './store';

export interface GoogleUser { sub: string; name: string; picture: string }
/** Checks a Google access token and returns who it belongs to (null if invalid or issued to another app). */
export type VerifyGoogle = (accessToken: string) => Promise<GoogleUser | null>;

export interface Deps {
  store: Store;
  verifyGoogle: VerifyGoogle;
  allowedOrigins: string[];
  now?: () => Date;
}

/** Minimum time between two submissions of the same player. */
export const SUBMIT_COOLDOWN_MS = 30_000;
const ENDINGS: Ending[] = ['bad', 'good', 'secret'];

const publicEntry = (r: ScoreRow, position: number) => ({ position, name: r.name, avatar: r.avatar, score: r.score, monster: r.monster, ending: r.ending, date: r.createdAt });

function cors(origin: string | null, allowed: string[]): Record<string, string> {
  if (!origin || !allowed.includes(origin)) return {};
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', vary: 'origin' };
}

/** Validates what the game sends. Returns an error message, or null if it's fine. */
export function validateSubmission(b: unknown): string | null {
  if (!b || typeof b !== 'object') return 'invalid body';
  const { score, monster, ending } = b as Record<string, unknown>;
  if (!Number.isInteger(score) || (score as number) < 0) return 'invalid score';
  if (typeof monster !== 'string' || !SPECIES[monster]) return 'invalid monster';
  if (typeof ending !== 'string' || !ENDINGS.includes(ending as Ending)) return 'invalid ending';
  const s = score as number;
  if (s > maxPossibleScore()) return 'impossible score';
  if (ending === 'secret' && s < SCORE.secretEnding) return 'impossible score';
  if (ending !== 'secret' && s > maxPossibleScore() - SCORE.secretEnding) return 'impossible score';
  return null;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const url = new URL(req.url);
  const headers = { 'content-type': 'application/json', ...cors(req.headers.get('origin'), deps.allowedOrigins) };
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });

  if (req.method === 'GET' && url.pathname === '/ranking') {
    const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit')) || 50));
    const rows = await deps.store.top(limit);
    return json({ entries: rows.map((r, i) => publicEntry(r, i + 1)) });
  }

  if (req.method === 'POST' && url.pathname === '/scores') {
    const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return json({ error: 'sign in required' }, 401);
    const user = await deps.verifyGoogle(token);
    if (!user) return json({ error: 'invalid google sign-in' }, 401);

    let body: unknown;
    try { body = await req.json(); } catch { return json({ error: 'invalid body' }, 400); }
    const problem = validateSubmission(body);
    if (problem) return json({ error: problem }, 400);

    const now = (deps.now ?? (() => new Date()))();
    const last = await deps.store.lastSubmissionAt(user.sub);
    if (last && now.getTime() - new Date(last).getTime() < SUBMIT_COOLDOWN_MS) return json({ error: 'too many submissions' }, 429);

    const b = body as { score: number; monster: string; ending: Ending };
    const row = {
      googleSub: user.sub,
      name: (user.name || 'Jogador').trim().slice(0, 40),
      avatar: /^https:\/\/[a-z0-9.-]*googleusercontent\.com\//.test(user.picture) ? user.picture : '',
      score: b.score, monster: b.monster, ending: b.ending, createdAt: now.toISOString(),
    };
    const id = await deps.store.insert(row);
    const position = await deps.store.positionOf(id, row.score);
    return json({ position, entry: publicEntry({ id, ...row }, position) }, 201);
  }

  return json({ error: 'not found' }, 404);
}

/** Real Google check: the token must be valid and issued to our OAuth client. */
export function googleVerifier(clientId: string, fetchFn: typeof fetch = fetch): VerifyGoogle {
  return async (accessToken) => {
    const info = await fetchFn(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
    if (!info.ok) return null;
    const t = (await info.json()) as { aud?: string; azp?: string; sub?: string };
    if (t.aud !== clientId && t.azp !== clientId) return null;
    const me = await fetchFn('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${accessToken}` } });
    if (!me.ok) return null;
    const u = (await me.json()) as { sub?: string; name?: string; picture?: string };
    if (!u.sub || u.sub !== t.sub) return null;
    return { sub: u.sub, name: u.name ?? '', picture: u.picture ?? '' };
  };
}
