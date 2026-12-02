import { playMusic, sfx, playAmbience } from './audio';
import type { SongId } from './songs';
import { game, healAll, type Dir, type Mon } from './state';
import { MAPS } from './maps';

export type Portrait = 'adriana' | 'scared' | 'despair' | 'happy' | 'worried' | 'running' | 'ze';
export interface Line { t: string; who?: string; img?: string; mon?: string; portrait?: Portrait | null }

export interface BattleCfg {
  enemies: { sp: string; lv: number; hp?: number }[];
  trainer?: string;
  boss?: boolean;
  canFlee?: boolean;
  music?: SongId;
  bg?: string;
  party?: Mon[]; // temporary party (doesn't use the saved party)
  surprise?: boolean; // enemy attacks first
  openingMessage?: string; // text shown when the enemy attacks first (default: "É um ataque surpresa!")
  firstStrike?: boolean; // player attacks first
  wild?: boolean;
}

export interface BattleResult {
  outcome: 'win' | 'lose' | 'flee'; enemyHp: number; enemyMax: number;
  /** HP of the player's monster that ended the battle (for the score). */
  playerHp: number; playerMax: number;
}

/** What the end-of-game screen shows and sends to the ranking. */
export interface FinalScore { score: number; monster: string; ending: 'bad' | 'good' | 'secret' }

export interface UI {
  say(l: Line): Promise<void>;
  choose(q: string, opts: string[], cancel?: number): Promise<number>;
  battle(c: BattleCfg): Promise<BattleResult>;
  card(title: string, sub: string): Promise<void>;
  fade(on: boolean): Promise<void>;
  black(on: boolean): void;
  starter(): Promise<string>;
  credits(): Promise<void>;
  /** Final score + "send to the ranking" (resolves when the player leaves the screen). */
  scoreScreen(f: FinalScore): Promise<void>;
  shake(): void;
  tremor(on: boolean): void; // continuous shake until turned off
  glow(ms: number): Promise<void>; // light that starts in the center and gradually takes over the screen
  flash(color?: string): void;
  toast(t: string): void;
  refresh(): void;
  title(): void;
}

let ui: UI;
export function bindUI(u: UI) { ui = u; }

/** Player movement state (read by the overworld). */
export const motion = { moving: false, t: 0, fromX: 0, fromY: 0, prevX: 0, prevY: 0, step: 0 };

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function mapMusic() {
  const m = MAPS[game.s.map];
  playMusic(typeof m.music === 'function' ? m.music() : m.music);
  playAmbience(m.ambience ?? null);
}

export const d = {
  say: (t: string, who?: string, img?: string) => ui.say({ t, who, img }),
  line: (l: Line) => ui.say(l),
  async lines(arr: (string | Line)[]) { for (const l of arr) await ui.say(typeof l === 'string' ? { t: l } : l); },
  choose: (q: string, opts: string[], cancel?: number) => ui.choose(q, opts, cancel),
  battle: (c: BattleCfg) => ui.battle({ bg: MAPS[game.s.map].bg, ...c }),
  card: (a: string, b: string) => ui.card(a, b),
  fade: (on: boolean) => ui.fade(on),
  black: (on: boolean) => ui.black(on),
  starter: () => ui.starter(),
  credits: () => ui.credits(),
  scoreScreen: (f: FinalScore) => ui.scoreScreen(f),
  shake: () => ui.shake(),
  tremor: (on: boolean) => ui.tremor(on),
  glow: (ms: number) => ui.glow(ms),
  flash: (c?: string) => ui.flash(c),
  toast: (t: string) => ui.toast(t),
  refresh: () => ui.refresh(),
  title: () => ui.title(),
  wait,
  music: playMusic,
  sfx,
  mapMusic,
  heal() { healAll(game.s.party); },
  warp(map: string, at: string | [number, number], dir?: Dir) {
    const m = MAPS[map];
    const p = typeof at === 'string' ? m.marks[at] : at;
    if (!p) throw new Error(`Marker ${String(at)} does not exist in ${map}`);
    game.s.map = map;
    game.s.x = p[0];
    game.s.y = p[1];
    if (dir) game.s.dir = dir;
    motion.moving = false;
    motion.prevX = p[0];
    motion.prevY = p[1];
    mapMusic();
    ui.refresh();
  },
  async travel(map: string, at: string | [number, number], dir?: Dir) {
    sfx('door');
    await ui.fade(true);
    d.warp(map, at, dir);
    game.save();
    await wait(120);
    await ui.fade(false);
  },
  async give(id: string, n: number, name: string) {
    game.give(id, n);
    sfx('item');
    await ui.say({ t: `[Adriana recebeu ${n > 1 ? `${n}× ` : ''}${name}!]` });
  },
};

/** Runs a script while blocking player control. */
export async function run(fn: () => Promise<unknown>) {
  game.busy++;
  try { await fn(); } catch (e) { console.error(e); } finally { game.busy = Math.max(0, game.busy - 1); ui.refresh(); }
}
