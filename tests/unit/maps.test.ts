// Maps: shape, reachability (same walking rules as the overworld), chase route and lighting.
import { describe, expect, it } from 'vitest';
import { LIGHTING, MAPS, posOf, type GameMap, type XY } from '../../src/game/maps';
import { BLOCK } from '../../src/game/sprites';
import { game } from '../../src/game/state';

/** Decorations that are intentionally out of reach. */
const OUT_OF_REACH = ['factory:shelf2']; // office bookshelf hidden behind a crate

const ENTRY: Record<string, XY> = { riverbank: [8, 18], factory: [13, 16], basement: [1, 2] };

/** Same rules as `passable` in Overworld.tsx. */
function passable(m: GameMap, x: number, y: number) {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
  const t = m.grid[y][x];
  if (t === 'Q') { if (!m.gate?.()) return false; } else if (BLOCK.has(t)) return false;
  if (m.npcs?.some((n) => (!n.show || n.show()) && posOf(m, n.at)[0] === x && posOf(m, n.at)[1] === y)) return false;
  if (m.objs?.some((o) => !o.walkable && (!o.show || o.show()) && posOf(m, o.at)[0] === x && posOf(m, o.at)[1] === y)) return false;
  return true;
}

/** Breadth-first search: distance (in steps) from `from` to every reachable tile. */
function distances(m: GameMap, from: XY) {
  const dist = new Map<string, number>([[from.join(','), 0]]);
  const q: XY[] = [from];
  while (q.length) {
    const [x, y] = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (!dist.has(k) && passable(m, x + dx, y + dy)) { dist.set(k, dist.get(`${x},${y}`)! + 1); q.push([x + dx, y + dy]); }
    }
  }
  return dist;
}
const reachableNextTo = (dist: Map<string, number>, [x, y]: XY) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => dist.has(`${x + dx},${y + dy}`));

describe.each(Object.keys(ENTRY))('map %s', (id) => {
  const m = MAPS[id];

  it('every row has the same width', () => {
    for (const row of m.rows) expect(row.length).toBe(m.w);
  });

  it('warps, people and objects can be reached from the entrance', () => {
    const dist = distances(m, ENTRY[id]);
    for (const w of m.warps ?? []) expect(reachableNextTo(dist, w.at) || dist.has(w.at.join(',')), `warp at ${w.at}`).toBe(true);
    for (const n of m.npcs ?? []) expect(reachableNextTo(dist, posOf(m, n.at)), `npc ${n.id}`).toBe(true);
    for (const o of m.objs ?? []) {
      if (o.walkable || (o.show && !o.show()) || !o.act || OUT_OF_REACH.includes(`${id}:${o.id}`)) continue;
      expect(reachableNextTo(dist, posOf(m, o.at)), `object ${o.id}`).toBe(true);
    }
  });
});

describe('basement encounters', () => {
  it('no Esgotinho in the basement, before or after the two story battles', () => {
    const table = MAPS.basement.enc!.table;
    game.set('b4', false);
    expect(table().map((e) => e.sp)).not.toContain('esgotinho');
    game.set('b4');
    expect(table().map((e) => e.sp)).not.toContain('esgotinho');
    game.set('b4', false);
  });
});

describe('basement chase', () => {
  it('debris blocks the direct path but there is still a long route from the door to the stairs', () => {
    const m = MAPS.basement;
    const door = posOf(m, m.objs!.find((o) => o.kind === 'metal_door')!.at);
    const stairs = m.warps![0].at;
    const start: XY = [door[0], door[1] - 1];
    const direct = distances(m, start).get(stairs.join(','));
    game.set('chase');
    const withDebris = distances(m, start).get(stairs.join(','));
    expect(direct, 'stairs reachable before the chase').toBeDefined();
    expect(withDebris, 'stairs reachable during the chase').toBeDefined();
    expect(withDebris!).toBeGreaterThanOrEqual(60);
    expect(withDebris!).toBeGreaterThan(direct! * 2);
  });

  it('the three scares sit on the chase route', () => {
    const m = MAPS.basement;
    game.set('chase');
    const dist = distances(m, ENTRY.basement);
    const scares = (m.trigs ?? []).filter((t) => t.when && (game.set('chase'), true)).map((t) => t.area);
    expect(scares.length).toBeGreaterThanOrEqual(3);
    for (const [x, y] of scares) expect(dist.has(`${x},${y}`), `scare at ${x},${y}`).toBe(true);
  });

  it('music switches to the chase song', () => {
    const music = MAPS.basement.music as () => string;
    expect(music()).toBe('factory');
    game.set('chase');
    expect(music()).toBe('chase');
  });
});

describe('factory lighting', () => {
  const light = (id: string) => {
    const m = MAPS[id];
    return { dark: typeof m.dark === 'function' ? m.dark() : m.dark, radius: m.lightRadius?.() };
  };
  const { none, flashlight, lamps } = LIGHTING;

  it('three stages: no light (darkest, smallest circle) < flashlight < lamps', () => {
    expect(none.dark).toBeGreaterThan(flashlight.dark);
    expect(flashlight.dark).toBeGreaterThan(lamps.dark);
    expect(none.radius).toBeLessThan(flashlight.radius);
    expect(flashlight.radius).toBeLessThan(lamps.radius);
    expect(none.dark, 'still lets a little light around Adriana').toBeLessThan(1);
  });

  it('ground floor: no light on entering, a little with flashlight + batteries (same as the basement), lit with the lamps', () => {
    expect(light('factory')).toEqual(none);
    game.set('flashlight');
    expect(light('factory'), 'flashlight without batteries').toEqual(none);
    game.set('batteries');
    expect(light('factory')).toEqual(flashlight);
    expect(light('basement')).toEqual(flashlight);
    game.set('factory_light');
    expect(light('factory')).toEqual(lamps);
  });

  it('the flashlight breaking in the chase goes back to no light', () => {
    game.set('flashlight'); game.set('batteries'); game.set('flashlight_broken');
    expect(light('factory')).toEqual(none);
    expect(light('basement')).toEqual(none);
  });

  it('green sludge and water are not walkable', () => {
    expect(BLOCK.has('g')).toBe(true);
    expect(BLOCK.has('~')).toBe(true);
  });
});
