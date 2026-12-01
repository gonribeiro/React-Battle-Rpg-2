// Pure battle math (no React, no sound), shared by the battle screen and the tests.
import { MOVES, SPECIES, effectiveness } from './data';
import { stats, type Mon } from './state';

export const d6 = (rng: () => number = Math.random) => 1 + Math.floor(rng() * 6);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Multiplier for a stat stage (-3..+4): +25% per positive stage, symmetric drop for negative ones. */
export const stageMult = (s: number) => (s >= 0 ? 1 + 0.25 * s : 1 / (1 - 0.25 * s));

export interface HitInput {
  attacker: Mon;
  defender: Mon;
  moveId: string;
  atkStage?: number;
  defStage?: number;
  /** v1 rule: attack + die (1–6) against defense + die. */
  atkRoll: number;
  defRoll: number;
  rng?: () => number;
}

export interface HitResult { blocked: boolean; dmg: number; mult: number; crit: boolean }

/** Damage of a damaging move. Rolling 1 against 6 is a full block; rolling 6 may crit. */
export function computeHit({ attacker, defender, moveId, atkStage = 0, defStage = 0, atkRoll, defRoll, rng = Math.random }: HitInput): HitResult {
  const g = MOVES[moveId];
  const tD = SPECIES[defender.sp].type;
  const mult = effectiveness(g.type, tD);
  if (atkRoll === 1 && defRoll === 6) return { blocked: true, dmg: 0, mult, crit: false };
  const atkV = stats(attacker).atk * stageMult(atkStage) + atkRoll;
  const defV = stats(defender).def * stageMult(defStage) + defRoll;
  const stab = g.type === SPECIES[attacker.sp].type ? 1.2 : 1;
  const crit = atkRoll === 6 && rng() < 0.4;
  const lvF = 0.6 + attacker.lv * 0.12;
  const dmg = Math.max(1, Math.round(g.power * lvF * (atkV / defV) * stab * mult * (crit ? 1.5 : 1) * (0.9 + rng() * 0.2)));
  return { blocked: false, dmg, mult, crit };
}
