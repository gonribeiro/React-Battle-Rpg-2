// Saves written before the code was translated must keep working.
import { describe, expect, it } from 'vitest';
import { migrateSave } from '../../src/game/migrate';
import { game, type Save } from '../../src/game/state';
import { ITEMS, MOVES } from '../../src/game/data';
import { MAPS } from '../../src/game/maps';

const oldSave = () => ({
  v: 2, map: 'subsolo', x: 3, y: 4, dir: 'up', time: 10, battles: 3,
  party: [{ sp: 'marolinho', lv: 8, xp: 400, hp: 30, moves: ['investida', 'jato_agua', 'bolhas'], veneno: true }],
  bag: { cura: 2, aumentar_ataque: 1, antidoto: 1 },
  flags: { intro: true, b1: true, luz_fabrica: true, lanterna: true, pilhas: true, fuga: true, lanterna_quebrada: true, rota: 'secreta', pendente: 'abissal', it_margem: true },
  rest: { map: 'margem', x: 3, y: 16, dir: 'up' },
}) as unknown as Save;

describe('migrateSave', () => {
  it('converts maps, moves, items, flags and flag values', () => {
    const s = migrateSave(oldSave());
    expect(s.map).toBe('basement');
    expect(s.rest.map).toBe('riverbank');
    expect(s.party[0].moves).toEqual(['tackle', 'water_jet', 'bubbles']);
    expect(s.party[0].poisoned).toBe(true);
    expect(s.party[0]).not.toHaveProperty('veneno');
    expect(s.bag).toEqual({ heal: 2, attack_up: 1, antidote: 1 });
    expect(s.flags).toMatchObject({ factory_light: true, flashlight: true, batteries: true, chase: true, flashlight_broken: true, route: 'secret', pending: 'abissal', it_riverbank: true, b1: true });
    for (const k of ['luz_fabrica', 'lanterna', 'pilhas', 'fuga', 'rota', 'pendente']) expect(s.flags).not.toHaveProperty(k);
  });

  it('every converted id exists in the current game', () => {
    const s = migrateSave(oldSave());
    expect(MAPS[s.map]).toBeDefined();
    for (const id of s.party[0].moves) expect(MOVES[id]).toBeDefined();
    for (const id of Object.keys(s.bag)) expect(ITEMS[id]).toBeDefined();
  });

  it('old saves start with 0 points', () => {
    expect(migrateSave(oldSave()).score).toBe(0);
    expect(migrateSave({ ...oldSave(), score: 450 }).score).toBe(450);
  });

  it('is idempotent on an already migrated save', () => {
    const once = migrateSave(oldSave());
    expect(migrateSave(structuredClone(once))).toEqual(once);
  });

  it('game.load migrates old saves from localStorage', () => {
    localStorage.setItem('rbr2.save', JSON.stringify(oldSave()));
    expect(game.load()).toBe(true);
    expect(game.s.map).toBe('basement');
    expect(game.item('heal')).toBe(2);
  });

  it('rejects unknown save versions and broken JSON', () => {
    localStorage.setItem('rbr2.save', JSON.stringify({ ...oldSave(), v: 1 }));
    expect(game.load()).toBe(false);
    localStorage.setItem('rbr2.save', '{oops');
    expect(game.load()).toBe(false);
  });
});
