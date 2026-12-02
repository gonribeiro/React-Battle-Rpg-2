// Enhanced 16-bit look and sound (atmosphere per map, ambience, richer songs).
import { describe, expect, it } from 'vitest';
import { MAPS } from '../../src/game/maps';
import { ITEMS } from '../../src/game/data';
import { CLASSIC_SONGS, SONGS } from '../../src/game/songs';

const AMBIENCES = ['river', 'factory', 'basement'];

describe('atmosphere', () => {
  it('riverbank: lamp, factory door and fireflies are lights inside the map', () => {
    const m = MAPS.riverbank;
    expect(m.mood).toBeDefined();
    const lights = m.mood!.lights!(1.234);
    expect(lights.length).toBeGreaterThanOrEqual(2);
    for (const l of lights) {
      expect(l.x).toBeGreaterThanOrEqual(-16);
      expect(l.y).toBeGreaterThanOrEqual(-16);
      expect(l.x).toBeLessThanOrEqual(m.w * 16 + 16);
      expect(l.y).toBeLessThanOrEqual(m.h * 16 + 16);
      expect(l.r).toBeGreaterThan(0);
      expect(l.color).toMatch(/^\d+,\d+,\d+$/);
    }
  });

  it("Seu Zé's lamp can't be walked over", () => {
    const lamp = MAPS.riverbank.objs!.find((o) => o.kind === 'oil_lamp');
    expect(lamp).toBeDefined();
    expect(lamp!.walkable).toBeFalsy();
  });

  it('no light around Adriana at the riverbank (she has no flashlight there)', () => {
    expect(MAPS.riverbank.lightRadius).toBeUndefined();
  });

  it('the car has its headlights on: two beams pointing up the path', () => {
    const beams = MAPS.riverbank.mood!.lights!(0).filter((l) => l.cone);
    expect(beams).toHaveLength(2);
    for (const b of beams) expect(b.cone!.dir).toBeCloseTo(-Math.PI / 2);
  });

  it('Adriana starts on the path, in front of her car', () => {
    const m = MAPS.riverbank;
    expect(m.grid[19][8]).toBe('C');
    expect(m.grid[18][8]).toBe('=');
  });

  it('every ambience is a known one', () => {
    for (const m of Object.values(MAPS)) if (m.ambience) expect(AMBIENCES).toContain(m.ambience);
    expect(MAPS.riverbank.ambience).toBe('river');
  });
});

describe('story scenes in high detail', () => {
  it('keep their settings (the stairs scene stays upside down)', async () => {
    const { SCENES } = await import('../../src/game/scenes');
    expect(SCENES.stairs.flipped).toBe(true);
    expect(SCENES.doctor.flipped).toBeFalsy();
  });
});

describe('enhanced river song', () => {
  it('same notes as the classic one, with 16-bit voices, echo and reverb', () => {
    const river = SONGS.river;
    const classic = CLASSIC_SONGS.river!;
    expect(river.reverb).toBeDefined();
    expect(river.echo).toBeDefined();
    expect(river.tracks.slice(0, 3).map((t) => t.notes)).toEqual(classic.tracks.map((t) => t.notes));
    expect(river.tracks.every((t) => t.instr)).toBe(true);
  });
});

describe('items on the map', () => {
  it('each item says what it holds (red flask = Cura, green = Antídoto)', () => {
    const found: string[] = [];
    for (const m of Object.values(MAPS)) for (const o of m.objs ?? []) if (o.kind === 'item') {
      expect(o.item, o.id).toBeDefined();
      expect(ITEMS[o.item!], o.id).toBeDefined();
      found.push(o.item!);
    }
    expect(found).toContain('heal');
    expect(found).toContain('antidote');
  });
});

describe("Adriana's own light", () => {
  it('factory: only while the lamps are off (she gives off no light herself)', async () => {
    const { game } = await import('../../src/game/state');
    game.set('factory_light', false);
    expect(MAPS.factory.ownLight!()).toBe(true);
    game.set('factory_light');
    expect(MAPS.factory.ownLight!()).toBe(false);
    game.set('factory_light', false);
  });
});
