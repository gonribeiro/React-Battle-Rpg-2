// Story mode score (rules from v1, adapted to this game's larger HP numbers).
// Only the story's mandatory battles score; random encounters give experience but no points.

/** Points for winning a mandatory battle. */
export const SCORE = {
  win: 100,
  perItem: 100, // each item left in the bag at the end of the battle
  hpPctMax: 100, // +1 per 1% of HP left (v1 gave +10 per HP point, with 5–16 HP)
  fullHp: 250, // the monster ends the battle with full HP
  secretEnding: 1000,
  easterEgg: 100, // each hidden secret found (once per playthrough)
} as const;

/** Optional secrets that give extra points (flags set when found). */
export const EASTER_EGGS = ['egg_sheet', 'egg_gon', 'egg_pc'] as const;

export interface BattleScoreInput {
  /** Total number of items in the bag after the battle. */
  items: number;
  hp: number;
  maxHp: number;
}

export interface BattleScore { win: number; items: number; hp: number; fullHp: number; total: number }

export function battleScore({ items, hp, maxHp }: BattleScoreInput): BattleScore {
  const pct = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
  const s = {
    win: SCORE.win,
    items: Math.max(0, Math.floor(items)) * SCORE.perItem,
    hp: Math.floor(pct * SCORE.hpPctMax),
    fullHp: hp >= maxHp && maxHp > 0 ? SCORE.fullHp : 0,
  };
  return { ...s, total: s.win + s.items + s.hp + s.fullHp };
}

/** Battles that score: the five mandatory ones (the final one is either vs Abissal or with Labareda). */
export const SCORED_BATTLES = ['nevoento', 'esgotinho', 'jararaca', 'escorpioso', 'abissal'] as const;

/** Most items a player can hold: the starting bag plus every item given or found (kept in sync by a unit test). */
export const MAX_ITEMS = 12;

/** Upper bound for a legit score, used by the ranking server to reject impossible values. */
export function maxPossibleScore(maxItems = MAX_ITEMS) {
  return SCORED_BATTLES.length * (SCORE.win + maxItems * SCORE.perItem + SCORE.hpPctMax + SCORE.fullHp) + SCORE.secretEnding
    + EASTER_EGGS.length * SCORE.easterEgg;
}
