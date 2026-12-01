// Story score rules (v1 rules, HP adapted to a percentage).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { battleScore, MAX_ITEMS, maxPossibleScore, SCORE } from '../../src/game/score';
import { game } from '../../src/game/state';

describe('battleScore', () => {
  it('v1 rules: +100 win, +100 per item, HP left, +250 with full HP', () => {
    expect(battleScore({ items: 4, hp: 80, maxHp: 80 })).toEqual({ win: 100, items: 400, hp: 100, fullHp: 250, total: 850 });
    expect(battleScore({ items: 0, hp: 40, maxHp: 80 })).toEqual({ win: 100, items: 0, hp: 50, fullHp: 0, total: 150 });
  });

  it('HP counts as a percentage (+1 per 1%), so big and small monsters are scored alike', () => {
    expect(battleScore({ items: 0, hp: 30, maxHp: 120 }).hp).toBe(25);
    expect(battleScore({ items: 0, hp: 10, maxHp: 40 }).hp).toBe(25);
    expect(battleScore({ items: 0, hp: 1, maxHp: 200 }).hp).toBe(0);
  });

  it('never goes negative or above the limits', () => {
    expect(battleScore({ items: -3, hp: -5, maxHp: 50 }).total).toBe(SCORE.win);
    expect(battleScore({ items: 0, hp: 999, maxHp: 50 }).hp).toBe(SCORE.hpPctMax);
  });
});

describe('limits used by the ranking server', () => {
  it('MAX_ITEMS matches the starting bag plus every item given or found in the game', () => {
    const src = ['src/game/story.ts', 'src/game/maps.ts'].map((f) => readFileSync(resolve(process.cwd(), f), 'utf8')).join('\n');
    const found = [...src.matchAll(/pickUpItem\('\w+', '\w+', (\d+)\)/g)].reduce((a, m) => a + Number(m[1]), 0);
    const given = [...src.matchAll(/d\.give\('\w+', (\d+)/g)].reduce((a, m) => a + Number(m[1]), 0);
    const start = Object.values(game.s.bag).reduce((a, n) => a + n, 0);
    expect(start + found + given).toBe(MAX_ITEMS);
  });

  it('max possible score = 5 perfect battles with every item + secret bonus + the 3 hidden secrets', () => {
    expect(maxPossibleScore()).toBe(5 * (100 + MAX_ITEMS * 100 + 100 + 250) + 1000 + 3 * 100);
  });
});
