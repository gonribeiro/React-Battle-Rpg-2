// Monster progression and save handling.
import { describe, expect, it } from 'vitest';
import { MOVES, SPECIES } from '../../src/game/data';
import { evolve, formatTime, gainXp, game, healAll, learn, makeMon, stats, xpFor } from '../../src/game/state';

describe('monsters', () => {
  it('makeMon starts at full HP with at most 4 moves, strongest first', () => {
    for (const sp of Object.keys(SPECIES)) {
      const m = makeMon(sp, 20);
      expect(m.hp).toBe(stats(m).maxHp);
      expect(m.moves.length).toBeGreaterThan(0);
      expect(m.moves.length).toBeLessThanOrEqual(4);
      const powers = m.moves.map((id) => MOVES[id].power || -1);
      expect([...powers].sort((a, b) => b - a)).toEqual(powers);
    }
  });

  it('stats grow with level', () => {
    const a = stats(makeMon('marolinho', 5));
    const b = stats(makeMon('marolinho', 15));
    for (const k of ['maxHp', 'atk', 'def', 'spd'] as const) expect(b[k]).toBeGreaterThan(a[k]);
  });

  it('gainXp levels up, keeps the HP gap and learns moves on the way', () => {
    const m = makeMon('marolinho', 5);
    m.hp -= 5;
    const ev = gainXp(m, xpFor(9) - m.xp);
    expect(m.lv).toBe(9);
    expect(ev.filter((e) => e.kind === 'level').map((e) => e.lv)).toEqual([6, 7, 8, 9]);
    expect(m.hp).toBe(stats(m).maxHp - 5);
    const expected = SPECIES.marolinho.learnset.filter(([lv]) => lv > 5 && lv <= 9).map(([, g]) => g);
    for (const g of expected) expect(m.moves).toContain(g);
  });

  it('a fainted monster stays at 0 HP when it levels up', () => {
    const m = makeMon('marolinho', 5);
    m.hp = 0;
    gainXp(m, xpFor(7) - m.xp);
    expect(m.hp).toBe(0);
  });

  it('learn replaces the weakest move when there are already 4', () => {
    const m = makeMon('marolinho', 5);
    m.moves = ['tackle', 'water_jet', 'bubbles', 'wave'];
    const weakest = [...m.moves].sort((a, b) => (MOVES[a].power || 6.5) - (MOVES[b].power || 6.5))[0];
    const ev = learn(m, 'tsunami');
    expect(ev[0]).toMatchObject({ kind: 'forget', move: 'tsunami', old: weakest });
    expect(m.moves).toContain('tsunami');
    expect(m.moves).not.toContain(weakest);
    expect(learn(m, 'tsunami')).toEqual([]);
  });

  it('starters evolve into their next form', () => {
    for (const sp of ['marolinho', 'faiscal', 'raizudo']) {
      const m = makeMon(sp, 18);
      evolve(m);
      expect(m.sp).toBe(SPECIES[sp].evolution!.into);
      expect(m.hp).toBeLessThanOrEqual(stats(m).maxHp);
    }
    const final = makeMon('maremoto', 20);
    expect(evolve(final)).toEqual([]);
    expect(final.sp).toBe('maremoto');
  });

  it('healAll restores HP and cures poison', () => {
    const m = makeMon('faiscal', 8);
    m.hp = 1; m.poisoned = true;
    healAll([m]);
    expect(m.hp).toBe(stats(m).maxHp);
    expect(m.poisoned).toBe(false);
  });
});

describe('save', () => {
  it('a new game starts at the riverbank with no money and 2 Cura + 2 Aumentar Ataque', () => {
    expect(game.s.map).toBe('riverbank');
    expect(game.s.bag).toEqual({ heal: 2, attack_up: 2 });
    expect(game.s).not.toHaveProperty('money');
  });

  it('save → load round-trips, and deleteSave removes save and checkpoint', () => {
    game.s.party = [makeMon('raizudo', 7)];
    game.set('factory_light');
    game.checkpoint();
    expect(game.hasSave()).toBe(true);
    expect(game.hasCheckpoint()).toBe(true);
    game.newGame();
    expect(game.load()).toBe(true);
    expect(game.s.party[0].sp).toBe('raizudo');
    expect(game.flag('factory_light')).toBe(true);
    game.deleteSave();
    expect(game.hasSave()).toBe(false);
    expect(game.hasCheckpoint()).toBe(false);
  });

  it('every save notifies listeners (used for the "Salvo" notice)', () => {
    let n = 0;
    const off = game.onSave(() => n++);
    game.save();
    game.checkpoint();
    off();
    game.save();
    expect(n).toBe(2);
  });

  it('give removes the item from the bag when it reaches zero', () => {
    game.give('heal', -2);
    expect(game.item('heal')).toBe(0);
    expect(game.s.bag).not.toHaveProperty('heal');
  });

  it('formatTime', () => {
    expect(formatTime(0)).toBe('0h00');
    expect(formatTime(3 * 3600 + 7 * 60 + 59)).toBe('3h07');
  });
});
