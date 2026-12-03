// Enhanced 16-bit look and sound (atmosphere per map, ambience, richer songs).
import { describe, expect, it } from 'vitest';
import { BEAM, MAPS } from '../../src/game/maps';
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

  it('no light around Adriana at the riverbank (only the beam of her phone)', () => {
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
    const classic = CLASSIC_SONGS.river;
    expect(river.reverb).toBeDefined();
    expect(river.echo).toBeDefined();
    expect(river.tracks.slice(0, 3).map((t) => t.notes)).toEqual(classic.tracks.map((t) => t.notes));
    expect(river.tracks.every((t) => t.instr)).toBe(true);
  });
});

describe('every song in 16-bit', () => {
  it('keeps all the notes of its classic version, and the melodic tracks use 16-bit voices', () => {
    for (const [id, song] of Object.entries(SONGS)) {
      const classic = CLASSIC_SONGS[id as keyof typeof SONGS];
      const notes = song.tracks.map((t) => t.notes);
      for (const t of classic.tracks) expect(notes, `${id}: ${t.notes.slice(0, 20)}`).toContain(t.notes);
      expect(song.tracks.filter((t) => t.wave !== 'drums').every((t) => t.instr), id).toBe(true);
      expect(song.reverb, id).toBeDefined();
      expect(song.bpm, id).toBe(classic.bpm);
    }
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

describe("Adriana's light (a short beam ahead of her, not a glow around her)", () => {
  it('riverbank: the phone\'s flashlight', () => {
    expect(MAPS.riverbank.beam!()).toBe(BEAM.phone);
  });
  it('factory: only while the lamps are off; the real flashlight reaches a bit further than the phone', async () => {
    const { game } = await import('../../src/game/state');
    game.set('factory_light', false);
    expect(MAPS.factory.beam!()).toBe(BEAM.phone);
    game.set('flashlight'); game.set('batteries');
    expect(MAPS.factory.beam!()).toBe(BEAM.flashlight);
    game.set('factory_light');
    expect(MAPS.factory.beam!()).toBe(0);
    game.set('factory_light', false);
    // basement chase: the flashlight broke, she's back to the phone
    game.set('flashlight_broken');
    expect(MAPS.basement.beam!()).toBe(BEAM.phone);
    for (const k of ['flashlight', 'batteries', 'flashlight_broken']) game.set(k, false);
  });
});

describe('pixel-art toolkit of the redrawn scenes', () => {
  it('shades with the ramp ends and outlines a figure only around it', async () => {
    const { Art, shade, hex } = await import('../../src/game/sceneArt');
    const cols = [hex('#000000'), hex('#808080'), hex('#ffffff')];
    expect(shade(cols, 0, 3, 3)).toEqual(cols[0]);
    expect(shade(cols, 1, 3, 3)).toEqual(cols[2]);
    const a = new Art(8, 8);
    a.rect(3, 3, 2, 2, hex('#ff0000'), 1, 1);
    a.outline(1, hex('#000000'));
    const painted = [...Array(64).keys()].filter((i) => a.d[i * 4 + 3] > 0).length;
    expect(painted).toBe(4 + 8); // the 2×2 figure and its 8 outline pixels (no corners)
    expect(a.get(2, 3)).toEqual([0, 0, 0]);
    expect(a.get(3, 3)).toEqual([255, 0, 0]);
  });

  it('the hospital, the factory hall and the stairs are the redrawn ones', async () => {
    const { SCENES } = await import('../../src/game/scenes');
    const { HD_SCENES } = await import('../../src/game/scenesHd');
    for (const id of ['doctor', 'office', 'stairs']) expect(SCENES[id]).toBe(HD_SCENES[id]);
  });
});
