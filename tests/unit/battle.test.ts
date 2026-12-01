// Battle math (v1 rule: attack + die against defense + die).
import { describe, expect, it } from 'vitest';
import { clamp, computeHit, d6, stageMult } from '../../src/game/battle';
import { makeMon } from '../../src/game/state';

const fixed = (v: number) => () => v;
const hit = (over: Partial<Parameters<typeof computeHit>[0]> = {}) => computeHit({
  attacker: makeMon('marolinho', 10), defender: makeMon('esgotinho', 10), moveId: 'tackle',
  atkRoll: 3, defRoll: 3, rng: fixed(0.5), ...over,
});

describe('dice and stages', () => {
  it('d6 always rolls 1..6', () => {
    expect(d6(fixed(0))).toBe(1);
    expect(d6(fixed(0.9999))).toBe(6);
    for (let i = 0; i < 500; i++) { const r = d6(); expect(r).toBeGreaterThanOrEqual(1); expect(r).toBeLessThanOrEqual(6); }
  });
  it('stage multipliers and clamp', () => {
    expect(stageMult(0)).toBe(1);
    expect(stageMult(2)).toBe(1.5);
    expect(stageMult(-2)).toBeCloseTo(1 / 1.5);
    expect(clamp(9, -3, 4)).toBe(4);
    expect(clamp(-9, -3, 4)).toBe(-3);
  });
});

describe('computeHit', () => {
  it('rolling 1 against 6 is a full block', () => {
    expect(hit({ atkRoll: 1, defRoll: 6 })).toMatchObject({ blocked: true, dmg: 0 });
  });

  it('always deals at least 1 damage', () => {
    const r = hit({ attacker: makeMon('marolinho', 1), defender: makeMon('maremoto', 40), atkRoll: 1, defRoll: 5, defStage: 4 });
    expect(r.dmg).toBe(1);
  });

  it('a higher attack roll hits harder', () => {
    expect(hit({ atkRoll: 5 }).dmg).toBeGreaterThan(hit({ atkRoll: 2 }).dmg);
  });

  it('super effective, not very effective and same-type bonus', () => {
    const fire = makeMon('faiscal', 10);
    const sup = hit({ moveId: 'water_jet', defender: fire });
    const neutral = hit({ moveId: 'tackle', defender: fire });
    expect(sup.mult).toBeGreaterThan(1);
    expect(sup.dmg).toBeGreaterThan(neutral.dmg);
    const weak = hit({ moveId: 'water_jet', defender: makeMon('raizudo', 10) });
    expect(weak.mult).toBeLessThan(1);
  });

  it('a 6 can crit (×1.5) depending on luck', () => {
    const crit = hit({ atkRoll: 6, rng: fixed(0.1) });
    const normal = hit({ atkRoll: 6, rng: fixed(0.5) });
    expect(crit.crit).toBe(true);
    expect(normal.crit).toBe(false);
    expect(crit.dmg).toBeGreaterThan(normal.dmg);
    expect(hit({ atkRoll: 5, rng: fixed(0.1) }).crit).toBe(false);
  });

  it('attack and defense stages change the damage', () => {
    expect(hit({ atkStage: 2 }).dmg).toBeGreaterThan(hit().dmg);
    expect(hit({ defStage: 2 }).dmg).toBeLessThan(hit().dmg);
  });
});
