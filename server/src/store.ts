// Storage of ranking entries. The handler only talks to `Store`, so tests can use an in-memory store.

export type Ending = 'bad' | 'good' | 'secret';

export interface ScoreRow {
  id: number;
  googleSub: string;
  name: string;
  avatar: string;
  score: number;
  monster: string;
  ending: Ending;
  createdAt: string;
}

export interface Store {
  insert(row: Omit<ScoreRow, 'id'>): Promise<number>;
  /** Best scores first; ties keep the order they were sent in. */
  top(limit: number): Promise<ScoreRow[]>;
  /** 1-based position of an entry in that same order. */
  positionOf(id: number, score: number): Promise<number>;
  /** When this player last sent a score (ISO date), if ever. */
  lastSubmissionAt(googleSub: string): Promise<string | null>;
}

// Minimal D1 types (avoids pulling @cloudflare/workers-types into the game's build).
interface D1Result<T> { results: T[] }
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  all<T>(): Promise<D1Result<T>>;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { last_row_id: number } }>;
}
export interface D1Database { prepare(sql: string): D1Stmt }

interface DbRow { id: number; google_sub: string; name: string; avatar: string; score: number; monster: string; ending: Ending; created_at: string }
const fromDb = (r: DbRow): ScoreRow => ({ id: r.id, googleSub: r.google_sub, name: r.name, avatar: r.avatar, score: r.score, monster: r.monster, ending: r.ending, createdAt: r.created_at });

export class D1Store implements Store {
  constructor(private db: D1Database) {}

  async insert(r: Omit<ScoreRow, 'id'>) {
    const res = await this.db
      .prepare('INSERT INTO scores (google_sub, name, avatar, score, monster, ending, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(r.googleSub, r.name, r.avatar, r.score, r.monster, r.ending, r.createdAt)
      .run();
    return res.meta.last_row_id;
  }

  async top(limit: number) {
    const { results } = await this.db.prepare('SELECT * FROM scores ORDER BY score DESC, id ASC LIMIT ?').bind(limit).all<DbRow>();
    return results.map(fromDb);
  }

  async positionOf(id: number, score: number) {
    const row = await this.db
      .prepare('SELECT COUNT(*) AS n FROM scores WHERE score > ? OR (score = ? AND id < ?)')
      .bind(score, score, id)
      .first<{ n: number }>();
    return (row?.n ?? 0) + 1;
  }

  async lastSubmissionAt(googleSub: string) {
    const row = await this.db
      .prepare('SELECT created_at FROM scores WHERE google_sub = ? ORDER BY created_at DESC LIMIT 1')
      .bind(googleSub)
      .first<{ created_at: string }>();
    return row?.created_at ?? null;
  }
}
