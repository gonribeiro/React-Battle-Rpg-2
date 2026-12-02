// Consistency of the game data: every id referenced anywhere must exist.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { ITEMS, MOVES, SPECIES, TYPE_COLOR, TYPE_NAME, effectiveness, type ElementType } from '../../src/game/data';
import { SCENES } from '../../src/game/scenes';
import { BACKGROUNDS, PLATFORMS } from '../../src/game/backgrounds';
import { SONGS } from '../../src/game/songs';
import { MAPS } from '../../src/game/maps';

const root = (p: string) => resolve(process.cwd(), p);
const src = (f: string) => readFileSync(root(`src/${f}`), 'utf8');
const all = (re: RegExp, text: string) => [...text.matchAll(re)].map((m) => m[1]);
const TYPES = Object.keys(TYPE_NAME) as ElementType[];
const gameSources = () => ['game/story.ts', 'game/maps.ts', 'App.tsx', 'components/Ui.tsx', 'components/Battle.tsx'].map(src).join('\n');

describe('species', () => {
  it.each(Object.entries(SPECIES))('%s has valid moves, evolution, type and art', (id, sp) => {
    expect(TYPES).toContain(sp.type);
    for (const [lv, move] of sp.learnset) {
      expect(MOVES[move], `${id} learns unknown move ${move}`).toBeDefined();
      expect(lv).toBeGreaterThanOrEqual(1);
    }
    if (sp.evolution) {
      expect(SPECIES[sp.evolution.into], `${id} evolves into unknown ${sp.evolution.into}`).toBeDefined();
      expect(sp.evolution.level).toBeGreaterThan(1);
    }
    expect(existsSync(root(`public/${sp.img}`)), `missing art ${sp.img}`).toBe(true);
  });

  it('every species learns at least one damaging move at level 1–5', () => {
    for (const [id, sp] of Object.entries(SPECIES)) {
      const early = sp.learnset.filter(([lv, m]) => lv <= 5 && MOVES[m].power > 0);
      expect(early.length, id).toBeGreaterThan(0);
    }
  });
});

describe('poison', () => {
  it('Jararaca and Escorpioso do not poison (only Nevoento and Esgotinho do)', () => {
    for (const sp of ['jararaca', 'escorpioso']) {
      for (const [, m] of SPECIES[sp].learnset) expect(MOVES[m].effect?.poison, `${sp}: ${m}`).toBeFalsy();
    }
    for (const sp of ['nevoento', 'esgotinho']) expect(SPECIES[sp].learnset.some(([, m]) => MOVES[m].effect?.poison)).toBe(true);
  });
});

describe('moves and types', () => {
  it.each(Object.entries(MOVES))('%s is well-formed', (_id, m) => {
    expect(TYPES).toContain(m.type);
    expect(m.power).toBeGreaterThanOrEqual(0);
    expect(m.accuracy).toBeGreaterThan(0);
    expect(m.accuracy).toBeLessThanOrEqual(100);
    expect(m.name.length).toBeGreaterThan(0);
  });

  it('every type has a name and a color', () => {
    for (const t of TYPES) { expect(TYPE_NAME[t]).toBeTruthy(); expect(TYPE_COLOR[t]).toBeTruthy(); }
  });

  it('classic triangle: water > fire > grass > water', () => {
    expect(effectiveness('water', 'fire')).toBeGreaterThan(1);
    expect(effectiveness('fire', 'grass')).toBeGreaterThan(1);
    expect(effectiveness('grass', 'water')).toBeGreaterThan(1);
    expect(effectiveness('fire', 'water')).toBeLessThan(1);
    expect(effectiveness('normal', 'normal')).toBe(1);
  });
});

describe('references from the story, maps and UI', () => {
  const code = gameSources();

  it('story scenes exist (img: "scene:<id>")', () => {
    const ids = all(/'scene:(\w+)'/g, code);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(SCENES[id], `scene "${id}"`).toBeDefined();
  });

  it('the dialogue box strips the "scene:" prefix correctly', () => {
    // regression: a fixed slice(5) broke every scene when the prefix was renamed
    expect(src('components/Ui.tsx')).toMatch(/slice\('scene:'\.length\)/);
  });

  it('battle backgrounds exist', () => {
    for (const id of all(/bg: '(\w+)'/g, code)) expect(BACKGROUNDS[id], `background "${id}"`).toBeDefined();
    for (const m of Object.values(MAPS)) expect(BACKGROUNDS[m.bg], `map ${m.id} bg`).toBeDefined();
  });

  it('every battle background has a matching platform for the monsters', () => {
    expect(Object.keys(PLATFORMS).sort()).toEqual(Object.keys(BACKGROUNDS).sort());
  });

  it('songs exist', () => {
    const ids = [...all(/(?:music|playMusic)\('(\w+)'\)/g, code), ...all(/music: '(\w+)'/g, code)];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(SONGS[id as keyof typeof SONGS], `song "${id}"`).toBeDefined();
  });

  it('species used in battles, monsters and encounters exist', () => {
    const ids = [...all(/sp: '(\w+)'/g, code), ...all(/mon: '(\w+)'/g, code), ...all(/makeMon\('(\w+)'/g, code)];
    for (const id of ids) expect(SPECIES[id], `species "${id}"`).toBeDefined();
    for (const m of Object.values(MAPS)) for (const e of m.enc?.table() ?? []) expect(SPECIES[e.sp], `${m.id} encounter`).toBeDefined();
  });

  it('items given or picked up exist', () => {
    const ids = [...all(/pickUpItem\('\w+', '(\w+)'/g, code), ...all(/d\.give\('(\w+)'/g, code)];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(ITEMS[id], `item "${id}"`).toBeDefined();
  });

  it('character portraits exist as images', () => {
    const files = readdirSync(root('public/img/characters'));
    for (const p of ['scared', 'despair', 'happy', 'worried', 'running']) expect(files).toContain(`adriana_${p}.webp`);
    expect(files).toContain('adriana.webp');
    expect(files).toContain('ze.webp');
  });
});

describe('Escorpioso balance', () => {
  it('hits hard but has little HP: 22 at level 6 (its story battle)', async () => {
    const { stats, makeMon } = await import('../../src/game/state');
    expect(stats(makeMon('escorpioso', 6)).maxHp).toBe(22);
    expect(stats(makeMon('escorpioso', 6)).atk).toBe(stats(makeMon('faiscal', 6)).atk);
  });
});

describe('Abissal balance', () => {
  it('103 HP in the final battle (level 10): hard, but the secret ending can be won', async () => {
    const { stats, makeMon } = await import('../../src/game/state');
    expect(stats(makeMon('abissal', 10)).maxHp).toBe(103);
    expect(stats(makeMon('abissal', 10)).spd).toBeGreaterThan(stats(makeMon('faiscal', 9)).spd); // still faster than the starters
  });

  it("never lowers the player monster's attack or defense (author's choice: too punishing)", () => {
    for (const [, m] of SPECIES.abissal.learnset) {
      expect(MOVES[m].effect?.targetAtk, m).toBeFalsy();
      expect(MOVES[m].effect?.targetDef, m).toBeFalsy();
    }
  });
});
