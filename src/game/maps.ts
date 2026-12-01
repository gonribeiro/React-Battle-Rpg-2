// Game maps. Each character is a tile (see sprites.ts). Digits are position
// markers (they become the map's base floor).
import type { SongId } from './songs';
import { game, type Dir } from './state';
import * as S from './story';

export type XY = [number, number];

export interface Npc { id: string; at: string | XY; look: string; dir?: Dir; talk: () => Promise<void>; show?: () => boolean }
export interface Obj {
  id: string; at: string | XY; kind: string; act?: () => Promise<void>; show?: () => boolean;
  color?: string; active?: () => boolean;
  walkable?: boolean; // doesn't block movement (e.g. eyes in the dark)
}
export interface Warp { at: XY; to?: string; spawn?: string | XY; dir?: Dir; run?: () => Promise<boolean> }
export interface Trig { area: [number, number, number, number]; when?: () => boolean; run: () => Promise<void> }
export interface Enc { sp: string; min: number; max: number; w: number }

export interface MapDef {
  name: string;
  rows: string[];
  base: string;
  music: SongId | (() => SongId);
  dark?: number | (() => number); // darkness (0 to 1)
  lightRadius?: () => number; // radius of the light around Adriana (default 62)
  fireflies?: number; // fireflies blinking above the darkness
  dust?: number; // dust particles in the air (only visible where there's light)
  /** Swaps a tile according to progress (e.g. a monitor that shuts off). */
  dynamicTile?: (x: number, y: number, ch: string) => string;
  bg: string;
  enc?: { tiles: string; table: () => Enc[] };
  warps?: Warp[];
  npcs?: Npc[];
  objs?: Obj[];
  trigs?: Trig[];
  gate?: () => boolean;
}

export interface GameMap extends MapDef {
  id: string;
  grid: string[][];
  w: number;
  h: number;
  marks: Record<string, XY>;
}

const f = (k: string) => !!game.flag(k);
/** The flashlight is lit once Adriana has it and the batteries, until it breaks in the chase. */
/** Darkness (0–1) and light radius around Adriana in the factory: three stages. */
export const LIGHTING = {
  none: { dark: 0.985, radius: 24 }, // 1. no light (or the flashlight broke in the chase): very dark, little visibility
  flashlight: { dark: 0.975, radius: 36 }, // 2. flashlight with batteries: a little light (ground floor or basement)
  lamps: { dark: 0.3, radius: 62 }, // 3. ground-floor lamps switched on: lit
};
const flashlightOn = () => f('flashlight') && f('batteries') && !f('flashlight_broken');
const factoryLight = () => (flashlightOn() ? LIGHTING.flashlight : LIGHTING.none);

// Debris that falls in the basement during the chase (always leaves a long, counterintuitive route to the stairs).
// Route: bottom corridor to the RIGHT, the whole hall to the LEFT, zigzag near the wall,
// narrow passage up and a loop over the top to the stairs (~72 steps; without debris it's 22).
const CHASE_DEBRIS: XY[] = [
  // lower hall: only exit at the far right
  ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((x): XY => [x, 11]),
  // middle row: only passes at the far left
  ...[5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((x): XY => [x, 9]), [22, 9],
  // zigzag near the wall
  [6, 7], [8, 8],
  // corridor going up: only one passage left
  [9, 6], [10, 6], [11, 6],
  // upper area: blocks the direct path and the shortcut, forcing the loop over the top
  [7, 3], [7, 4], [7, 5], [6, 4], [6, 5], [5, 4], [5, 5], [13, 3], [14, 2],
];

const DEFS: Record<string, MapDef> = {
  riverbank: {
    name: 'Margem do Rio', base: '.', music: 'river', dark: 0.55, bg: 'river', fireflies: 22,
    rows: [
      '##############################',
      '##WWWWWWWWWWWWWWWWWWWW########',
      '##WWWWWWWWWWWWWWWWWWWW##,,,,##',
      '##WWWWWWWWWWWWWWWWWWWW#,,,,,,#',
      '##WWWWWWWWDWWWWWWWWWWW.,,,..,#',
      '##ff......1...cc...b......,,,#',
      '#,,,......=====....p.....,,,,#',
      '#,,,,..===.....=...p......,,.#',
      '~~~~~~~~~~~~~~~~~~~gg~~~~.=..#',
      '~~~~~~~~~~~~~~~~~~~~~~~~~.=..#',
      '~~~~~~~~~~~~~~~~~~~~~~~~~.=,,#',
      '#..2,,,,,,......,,,,,.....=,,#',
      '#..,,,,,,,,...........======.#',
      '#..,,,,#,,,.....====....,,,,.#',
      '#.......=========..,,,,,,,,..#',
      '#..C....=....,,,,,,,,..#.....#',
      '#..3....=...,,,,,..........#.#',
      '#.......=.........######.....#',
      '#.#.#........#...............#',
      '##############################',
    ],
    enc: {
      tiles: ',',
      table: () => [{ sp: 'nevoento', min: 2, max: 4, w: 3 }, { sp: 'esgotinho', min: 2, max: 4, w: 2 }],
    },
    warps: [{ at: [10, 4], run: S.factoryEntrance }],
    npcs: [{ id: 'ze', at: '2', look: 'ze', dir: 'down', talk: S.ze }],
    objs: [
      { id: 'sign', at: [6, 5], kind: 'sign', act: S.riverbankSign },
      { id: 'item_riverbank', at: [27, 3], kind: 'item', act: S.pickUpItem('it_riverbank', 'antidote', 2), show: () => !f('it_riverbank') },
    ],
  },

  factory: {
    name: 'Fábrica — Térreo', base: 'f', dust: 220,
    // the corner computer shuts off after showing the message
    dynamicTile: (_x, _y, ch) => (ch === 'X' && f('pc_off') ? 'V' : ch), music: 'factory', dark: () => (f('factory_light') ? LIGHTING.lamps : factoryLight()).dark, bg: 'factory',
    // lamps off: very dark, or a little light with the flashlight (same as the basement)
    lightRadius: () => (f('factory_light') ? LIGHTING.lamps : factoryLight()).radius,
    rows: [
      'wwwwwwwwwwwwwwwwwwwwwwwwwwww',
      'wTTffffYYwddddddddwmmmfffffw',
      'wf5ffffccwddddddddwffffff6fw',
      'wffffffffwddddddddwcfffffffw',
      'wTAffffffwddddddddwcfffmmffw', // A = table with the contamination sheet
      'wffffffffwddddddddwffffffffw',
      'wwwwOwwwwwddddddddwwwwOwwwww',
      'wffffddddffffffffffddddffffw',
      'wfdddfffffccffffffpffddddffw',
      'wfddffff7fffmmmmfffpfffddffw',
      'wffffddddffffffffffddddffffw',
      'wwwwOwwwwwwwffffwwwwwwOwwwww',
      'wXVVffffTwwwffffwwwccfffcccw', // X = monitor on (corner), V = off
      'wf8ffffffwwwffffwwwcffff9fcw',
      'wffffffffwwwffffwwwcfffffffw',
      'wYYffffYYwwwffffwwwccffccccw',
      'wffffffffwwwf4ffwwwfffffffSw',
      'wwwwwwwwwwwwwDwwwwwwwwwwwwww',
    ],
    enc: {
      tiles: 'd',
      table: () => [{ sp: 'nevoento', min: 3, max: 5, w: 3 }, { sp: 'esgotinho', min: 3, max: 5, w: 3 }, { sp: 'jararaca', min: 3, max: 5, w: 2 }],
    },
    warps: [
      { at: [13, 17], to: 'riverbank', spawn: '1', dir: 'down' },
      { at: [26, 16], run: S.factoryStairs },
    ],
    trigs: [
      { area: [1, 1, 8, 5], when: () => !f('b2'), run: S.officeAmbush },
      // when leaving the entrance corridor and seeing the machines running in the hall
      { area: [12, 11, 4, 1], when: () => !f('saw_machines'), run: S.seeMachines },
    ],
    objs: [
      { id: 'office_doc', at: '5', kind: 'paper', act: S.officeDocument },
      { id: 'terminal', at: [1, 12], kind: 'hidden', act: S.controlRoomComputer },
      { id: 'sheet', at: [2, 4], kind: 'hidden', act: S.contaminationSheet },
      // bookshelves
      { id: 'shelf1', at: [7, 1], kind: 'hidden', act: S.bookshelf('[Livros antigos...]') }, // office (the right one is behind the crate)
      { id: 'shelf2', at: [8, 1], kind: 'hidden', act: S.bookshelf('[Livros antigos...]') },
      { id: 'shelf3', at: [1, 15], kind: 'hidden', act: S.bookshelf('[Anotações de contabilidade.]') }, // control room
      { id: 'shelf4', at: [2, 15], kind: 'hidden', act: S.bookshelf('[Registro de recursos humanos.]') },
      { id: 'shelf5', at: [7, 15], kind: 'hidden', act: S.bookshelf('[Anotações gerais.]') },
      { id: 'shelf6', at: [8, 15], kind: 'hidden', act: S.gonComic },
      { id: 'it_f1', at: '7', kind: 'item', act: S.pickUpItem('it_f1', 'heal', 1), show: () => !f('it_f1') },
      { id: 'it_f2', at: '9', kind: 'item', act: S.pickUpItem('it_f2', 'heal', 2), show: () => !f('it_f2') },
      { id: 'it_f3', at: '6', kind: 'item', act: S.pickUpItem('it_f3', 'antidote', 1), show: () => !f('it_f3') },
      { id: 'switch', at: [13, 14], kind: 'switch', act: S.lightSwitch, active: () => f('factory_light') },
      { id: 'flashlight', at: [26, 1], kind: 'flashlight', act: S.findFlashlight, show: () => !f('flashlight') },
      { id: 'batteries', at: [3, 14], kind: 'batteries', act: S.findBatteries, show: () => !f('batteries') },
    ],
  },

  basement: {
    name: 'Fábrica — Subsolo', base: 'f', dust: 160, music: () => (f('chase') ? 'chase' : 'factory'), dark: () => factoryLight().dark, bg: 'basement',
    lightRadius: () => factoryLight().radius,
    rows: [
      'wwwwwwwwwwwwwwwwwwwwwwww',
      'wSfffpddddddddddddpddddw',
      'w1ffppdddgggddddddpddddw',
      'wffffdddgggggddddddddddw',
      'wcfffdddddgggddddmmddddw',
      'wccffddddddddddddmmddddw',
      'wwwwwwwwwddddwwwwwwwwwww',
      'wffffffffddddffffffffffw',
      'wfgggfffff5ff6ffffgggffw',
      'wfgggffffffffffffffgggfw',
      'wffffffffffffffffffffffw',
      'wpppffffffffffffffffpppw',
      'wdddddddddd7dddddddddddw',
      'wddddddddddddddddddddddw',
      'wwwwwwwwwwwwwwwwwwwwwwww',
    ],
    enc: {
      tiles: 'd',
      table: () => (f('b4')
        ? [{ sp: 'jararaca', min: 5, max: 7, w: 2 }, { sp: 'escorpioso', min: 5, max: 7, w: 2 }, { sp: 'esgotinho', min: 5, max: 7, w: 1 }]
        : [{ sp: 'esgotinho', min: 4, max: 6, w: 3 }, { sp: 'nevoento', min: 4, max: 6, w: 2 }, { sp: 'escorpioso', min: 4, max: 6, w: 2 }]),
    },
    warps: [{ at: [1, 1], run: S.basementStairs }],
    // on entering the hall, the battles start (and resume where they left off if Adriana retreated)
    trigs: [
      { area: [9, 7, 4, 1], when: () => !f('b4'), run: S.basementSeen },
      // chase scares, at points the route must pass through
      { area: [10, 10, 1, 1], when: () => !!f('chase') && !f('scare0'), run: S.chaseScare(0) },
      { area: [12, 6, 1, 1], when: () => !!f('chase') && !f('scare1'), run: S.chaseScare(1) },
      { area: [10, 1, 1, 1], when: () => !!f('chase') && !f('scare2'), run: S.chaseScare(2) },
    ],
    objs: [
      { id: 'jararaca', at: '5', kind: 'monster', color: '#5a2a6a', act: S.basementMonsters, show: () => !f('b3') },
      { id: 'escorpioso', at: '6', kind: 'monster', color: '#6a3a1a', act: S.basementMonsters, show: () => !f('b4') },
      { id: 'eyes', at: '7', kind: 'eyes', show: () => f('eyes'), walkable: true },
      // During the chase, boxes, barrels and pipes fall and block the way back:
      // Adriana has to find another route in the dark to the stairs.
      ...CHASE_DEBRIS.map(([x, y], k): Obj => ({ id: `debris${k}`, at: [x, y], kind: 'debris', show: () => f('chase') })),
      { id: 'door', at: [11, 14], kind: 'metal_door', act: S.basementDoor },
      { id: 'it_s1', at: [22, 1], kind: 'item', act: S.pickUpItem('it_s1', 'heal', 1), show: () => !f('it_s1') },
    ],
  },

};

function parse(id: string, def: MapDef): GameMap {
  const w = Math.max(...def.rows.map((r) => r.length));
  const marks: Record<string, XY> = {};
  const grid = def.rows.map((row, y) => {
    if (row.length !== w) console.warn(`[map ${id}] row ${y} has ${row.length} columns (expected ${w})`);
    return Array.from({ length: w }, (_, x) => {
      const c = row[x] ?? 'x';
      if (c >= '0' && c <= '9') { marks[c] = [x, y]; return def.base; }
      return c;
    });
  });
  return { ...def, id, grid, w, h: grid.length, marks };
}

export const MAPS: Record<string, GameMap> = Object.fromEntries(
  Object.entries(DEFS).map(([id, def]) => [id, parse(id, def)]),
);

export const posOf = (m: GameMap, at: string | XY): XY => (typeof at === 'string' ? m.marks[at] : at);
