import { SPECIES, MOVES } from './data';
import { migrateSave } from './migrate';

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Mon {
  sp: string;
  lv: number;
  xp: number;
  hp: number;
  moves: string[];
  poisoned?: boolean;
}

export interface Pos { map: string; x: number; y: number; dir: Dir }

export interface Save {
  v: 2;
  map: string;
  x: number;
  y: number;
  dir: Dir;
  party: Mon[];
  bag: Record<string, number>;
  flags: Record<string, number | boolean | string>;
  rest: Pos;
  time: number; // seconds played
  battles: number;
  /** Story score (only the mandatory battles count; see score.ts). */
  score: number;
}

export interface Stats { maxHp: number; atk: number; def: number; spd: number }

export function stats(m: Mon): Stats {
  const b = SPECIES[m.sp].base;
  const L = m.lv;
  return {
    maxHp: Math.floor(10 + b.hp * (2.5 + L * 0.6)),
    atk: Math.floor(2 + b.atk * (1 + L * 0.22)),
    def: Math.floor(2 + b.def * (1 + L * 0.22)),
    spd: Math.floor(2 + b.spd * (1 + L * 0.2)),
  };
}

export const xpFor = (lv: number) => Math.floor(0.8 * lv * lv * lv);

export function makeMon(sp: string, lv: number): Mon {
  const learned = SPECIES[sp].learnset.filter(([l]) => l <= lv).map(([, g]) => g);
  const moves = [...new Set(learned)].slice(-4)
    .sort((a, b) => (MOVES[b].power || -1) - (MOVES[a].power || -1));
  const m: Mon = { sp, lv, xp: xpFor(lv), hp: 1, moves };
  m.hp = stats(m).maxHp;
  return m;
}

export const nameOf = (m: Mon) => SPECIES[m.sp].name;

export interface LevelEvent { kind: 'level' | 'learn' | 'forget'; lv?: number; move?: string; old?: string }

/** Adds experience and returns the events (level-ups and learned moves). */
export function gainXp(m: Mon, amount: number): LevelEvent[] {
  const ev: LevelEvent[] = [];
  m.xp += amount;
  while (m.lv < 50 && m.xp >= xpFor(m.lv + 1)) {
    const before = stats(m).maxHp;
    m.lv++;
    const after = stats(m).maxHp;
    if (m.hp > 0) m.hp = Math.min(after, m.hp + (after - before));
    ev.push({ kind: 'level', lv: m.lv });
    for (const [l, g] of SPECIES[m.sp].learnset) {
      if (l === m.lv && !m.moves.includes(g)) ev.push(...learn(m, g));
    }
  }
  return ev;
}

export function learn(m: Mon, g: string): LevelEvent[] {
  if (m.moves.includes(g)) return [];
  if (m.moves.length < 4) {
    m.moves.push(g);
    return [{ kind: 'learn', move: g }];
  }
  // Forgets the weakest attacking move.
  let idx = 0;
  let weakest = Infinity;
  m.moves.forEach((mv, i) => {
    const p = MOVES[mv].power || 6.5;
    if (p < weakest) { weakest = p; idx = i; }
  });
  const old = m.moves[idx];
  m.moves[idx] = g;
  return [{ kind: 'forget', move: g, old }];
}

/** Evolves the monster and returns the new moves learned. */
export function evolve(m: Mon): LevelEvent[] {
  const evolution = SPECIES[m.sp].evolution;
  if (!evolution) return [];
  const before = stats(m).maxHp;
  m.sp = evolution.into;
  const after = stats(m).maxHp;
  m.hp = Math.min(after, m.hp + (after - before));
  const ev: LevelEvent[] = [];
  for (const [l, g] of SPECIES[m.sp].learnset) if (l <= m.lv && !m.moves.includes(g)) ev.push(...learn(m, g));
  return ev;
}

export function healAll(party: Mon[]) {
  for (const m of party) { m.hp = stats(m).maxHp; m.poisoned = false; }
}

const KEY = 'rbr2.save';
const KEY_CP = 'rbr2.checkpoint';

type Listener = () => void;

class Game {
  s: Save = Game.blank();
  busy = 0;
  private listeners = new Set<Listener>();
  started = Date.now();

  static blank(): Save {
    return {
      v: 2, map: 'riverbank', x: 3, y: 16, dir: 'up', party: [],
      bag: { heal: 2, attack_up: 2 }, flags: {},
      rest: { map: 'riverbank', x: 3, y: 16, dir: 'up' }, time: 0, battles: 0, score: 0,
    };
  }

  subscribe(fn: Listener) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  emit() { this.listeners.forEach((f) => f()); }

  newGame() { this.s = Game.blank(); this.started = Date.now(); this.emit(); }

  flag(k: string) { return this.s.flags[k]; }
  set(k: string, v: number | boolean | string = true) { this.s.flags[k] = v; this.emit(); }

  item(id: string) { return this.s.bag[id] ?? 0; }
  give(id: string, n = 1) { this.s.bag[id] = this.item(id) + n; if (this.s.bag[id] <= 0) delete this.s.bag[id]; this.emit(); }

  tickTime() {
    const now = Date.now();
    this.s.time += (now - this.started) / 1000;
    this.started = now;
  }

  private saveListeners = new Set<() => void>();
  /** Notifies every time the game is saved (used to show "Salvo" on screen). */
  onSave(fn: () => void) { this.saveListeners.add(fn); return () => { this.saveListeners.delete(fn); }; }

  save(key = KEY) {
    this.tickTime();
    try { localStorage.setItem(key, JSON.stringify(this.s)); } catch { return; /* out of space */ }
    if (key === KEY) this.saveListeners.forEach((f) => f());
  }
  checkpoint() { this.save(KEY_CP); this.save(KEY); }
  hasSave() { return !!localStorage.getItem(KEY); }
  /** The story endings finish the playthrough: no "Continuar", only "Novo jogo". */
  deleteSave() { localStorage.removeItem(KEY); localStorage.removeItem(KEY_CP); }
  hasCheckpoint() { return !!localStorage.getItem(KEY_CP); }
  load(key = KEY): boolean {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    try {
      const s = JSON.parse(raw) as Save;
      if (s.v !== 2) return false;
      this.s = migrateSave(s);
      this.started = Date.now();
      this.emit();
      return true;
    } catch { return false; }
  }
  loadCheckpoint() { return this.load(KEY_CP); }
}

export const game = new Game();

export function formatTime(seg: number) {
  const h = Math.floor(seg / 3600);
  const m = Math.floor((seg % 3600) / 60);
  return `${h}h${String(m).padStart(2, '0')}`;
}
