// Ranking client: Google sign-in (Google Identity Services, token flow) and the ranking API (Cloudflare Worker,
// code in server/). Configured by env vars at build time:
//   VITE_RANKING_API      e.g. https://react-battle-rpg-v2-ranking.<account>.workers.dev  (no trailing slash)
//   VITE_GOOGLE_CLIENT_ID the OAuth "Web application" client id from Google Cloud
import type { FinalScore } from './director';

export const RANKING_API = (import.meta.env.VITE_RANKING_API as string | undefined)?.replace(/\/$/, '') ?? '';
export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
export const rankingEnabled = () => !!RANKING_API;
/** Playing requires a Google sign-in (every finished playthrough goes to the ranking), when the ranking is configured. */
export const loginRequired = () => rankingEnabled() && !!GOOGLE_CLIENT_ID;

export interface RankingEntry {
  position: number;
  name: string;
  avatar: string;
  score: number;
  monster: string;
  ending: FinalScore['ending'];
  date: string;
}

export interface SubmitResult { position: number; entry: RankingEntry }

export async function fetchRanking(limit = 50): Promise<RankingEntry[]> {
  const res = await fetch(`${RANKING_API}/ranking?limit=${limit}`);
  if (!res.ok) throw new Error(`ranking ${res.status}`);
  const data = (await res.json()) as { entries: RankingEntry[] };
  return data.entries;
}

export async function submitScore(accessToken: string, f: FinalScore): Promise<SubmitResult> {
  const res = await fetch(`${RANKING_API}/scores`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(f),
  });
  if (!res.ok) throw new Error(`submit ${res.status}: ${await res.text()}`);
  return (await res.json()) as SubmitResult;
}

// ---------- Google sign-in (popup, works with our own button and the keyboard) ----------

interface TokenResponse { access_token?: string; expires_in?: number; error?: string }
interface GoogleOAuth2 {
  initTokenClient(cfg: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string }) => void }): { requestAccessToken(): void };
}
declare global { interface Window { google?: { accounts?: { oauth2?: GoogleOAuth2 } } } }

let gisLoading: Promise<void> | null = null;
function loadGoogle(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  gisLoading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { gisLoading = null; reject(new Error('google script')); };
    document.head.appendChild(s);
  });
  return gisLoading;
}

/** Signed-in player for this browser tab (Google access tokens last about 1 hour). */
export interface Session { token: string; expiresAt: number; name: string }
const SESSION_KEY = 'rbr2.google';

/** The current session, if its token is still valid for at least another minute. */
export function currentSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return s && s.expiresAt - Date.now() > 60_000 ? s : null;
  } catch { return null; }
}

/** Opens the Google sign-in popup (only name and photo are requested) and starts a session. */
export async function signInWithGoogle(): Promise<Session> {
  await loadGoogle();
  const r = await new Promise<TokenResponse>((resolve, reject) => {
    const client = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid profile',
      callback: (res) => (res.access_token ? resolve(res) : reject(new Error(res.error ?? 'no token'))),
      error_callback: (e) => reject(new Error(e.type)),
    });
    client.requestAccessToken();
  });
  let name = '';
  try {
    const me = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { authorization: `Bearer ${r.access_token}` } });
    if (me.ok) name = ((await me.json()) as { given_name?: string; name?: string }).given_name ?? '';
  } catch { /* the name is only for "Conectado como" */ }
  const s: Session = { token: r.access_token!, expiresAt: Date.now() + (r.expires_in ?? 3600) * 1000, name };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
  return s;
}

/** True when the player closed the Google popup or refused (not an error worth reporting). */
export const isCancel = (e: unknown) => /popup_closed|access_denied|popup_failed_to_open/.test(String((e as Error)?.message));
