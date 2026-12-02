// High-detail 32×32 pixel art for the outdoor tiles (grass, tall grass, trees, water, dirt, sludge).
// Same world as the 16×16 tiles (one tile = 16 world pixels), drawn at twice the resolution: the overworld
// renders at 2× and these tiles use every pixel. Textures are continuous across tiles (world-space noise),
// so the grid doesn't show. The static part of each tile is cached; only the animation is drawn every frame.
import { isGrass, neighbor } from './tiles16';
import { SPECIES } from './data';

const S = 32; // tile size in pixels
type G = CanvasRenderingContext2D;

// ---------------------------------------------------------------- helpers
/** Well-mixed integer hash (0–1): no visible diagonal patterns, unlike a plain linear combination. */
function hash(x: number, y: number, s = 0) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul((s | 0) + 0x3c6ef372, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (t: number) => t * t * (3 - 2 * t);
/**
 * Lattice values of the noise, remembered per (cell, seed): each one is shared by cell² pixels, so hashing it
 * once instead of for every pixel makes drawing the textures several times faster.
 */
const LAT = 256; // lattice side (covers maps up to 256 cells wide/tall per noise scale)
const lattices = new Map<number, Float32Array>();
function lattice(cell: number, seed: number) {
  const key = cell * 100003 + seed;
  let l = lattices.get(key);
  if (!l) { l = new Float32Array(LAT * LAT).fill(-1); lattices.set(key, l); }
  return l;
}
function latticeAt(l: Float32Array, x: number, y: number, seed: number) {
  const i = ((y + 8) & (LAT - 1)) * LAT + ((x + 8) & (LAT - 1));
  let v = l[i];
  if (v < 0) { v = hash(x, y, seed); l[i] = v; }
  return v;
}
/** Smooth value noise in world pixels (0–1), continuous across tiles. */
function noise(x: number, y: number, cell: number, seed: number) {
  const gx = x / cell, gy = y / cell;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = smooth(gx - x0), fy = smooth(gy - y0);
  const l = lattice(cell, seed);
  const a = latticeAt(l, x0, y0, seed), b = latticeAt(l, x0 + 1, y0, seed), c = latticeAt(l, x0, y0 + 1, seed), d = latticeAt(l, x0 + 1, y0 + 1, seed);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
/** Picks a color from a ramp with ordered dithering, so gradients look like hand-made pixel art. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function ramp(colors: string[], v: number, x: number, y: number) {
  const k = Math.max(0, Math.min(0.9999, v)) * (colors.length - 1);
  const i = Math.floor(k);
  const threshold = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  return colors[Math.min(colors.length - 1, i + (k - i > threshold ? 1 : 0))];
}
/** Parsed colors ("#rrggbb", "rgb(...)", "rgba(...)") → [r, g, b, alpha 0–1]. */
const colors = new Map<string, [number, number, number, number]>();
function rgba(c: string): [number, number, number, number] {
  let v = colors.get(c);
  if (v) return v;
  if (c[0] === '#') v = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 1];
  else { const n = c.slice(c.indexOf('(') + 1, -1).split(',').map(Number); v = [n[0], n[1], n[2], n[3] ?? 1]; }
  colors.set(c, v);
  return v;
}

/**
 * Pixel buffer for the cached (static) layers: writing pixels into memory and handing the image to the canvas
 * once is many times faster than one fillRect per pixel (it's what keeps entering a map instant on phones).
 */
class Pix {
  readonly data: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) { this.data = new Uint8ClampedArray(w * h * 4); }
  fill(c: string, x: number, y: number, w: number, h: number) {
    const [r, g, b, a] = rgba(c);
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.floor(x + w)), y1 = Math.min(this.h, Math.floor(y + h));
    const d = this.data;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      const i = (yy * this.w + xx) * 4;
      if (a >= 1) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; continue; }
      const da = d[i + 3] / 255, oa = a + da * (1 - a); // "source-over" blending
      d[i] = (r * a + d[i] * da * (1 - a)) / oa; d[i + 1] = (g * a + d[i + 1] * da * (1 - a)) / oa; d[i + 2] = (b * a + d[i + 2] * da * (1 - a)) / oa; d[i + 3] = oa * 255;
    }
  }
}
type Target = G | Pix;
function px(g: Target, c: string, x: number, y: number, w = 1, h = 1) {
  if (g instanceof Pix) g.fill(c, x, y, w, h);
  else { g.fillStyle = c; g.fillRect(x, y, w, h); }
}

// ---------------------------------------------------------------- palettes (daylight; the night grade darkens them)
const GRASS = ['#24561f', '#2d6826', '#36792e', '#418836', '#4d9840', '#5ba84b'];
const DIRT = ['#5a4128', '#6a4e30', '#7a5b39', '#8a6942', '#9a784d'];
const WATER = ['#14335e', '#18406f', '#1d4d80', '#235b91', '#2b69a1', '#3678b0'];
const LEAVES = ['#0f2e14', '#16401b', '#1e5223', '#27652b', '#337a35', '#43903f', '#58a64e', '#74bc63'];
const BARK = ['#24150b', '#352013', '#4a2d1a', '#5e3b22'];

// ---------------------------------------------------------------- grass
function grassBase(g: Target, ox: number, oy: number, tx: number, ty: number, darker = 0) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = noise(wx, wy, 40, 1) * 0.55 + noise(wx, wy, 11, 2) * 0.3 + noise(wx, wy, 4, 3) * 0.15 - darker;
    px(g, ramp(GRASS, v, wx, wy), ox + x, oy + y);
  }
}
function grassDetails(g: Target, ox: number, oy: number, tx: number, ty: number) {
  // short blades: dark base, light tip
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash(tx, ty, i) * 31), y = 3 + Math.floor(hash(tx, ty, i + 40) * 28);
    const h = 2 + Math.floor(hash(tx, ty, i + 80) * 3);
    px(g, '#24561f', ox + x, oy + y, 1, 1);
    px(g, i % 3 ? '#5ba84b' : '#6cb85a', ox + x, oy + y - h, 1, h);
    if (hash(tx, ty, i + 120) > 0.6) px(g, '#4d9840', ox + x + 1, oy + y - h + 1, 1, h - 1);
  }
  // clover patches and flowers, rare
  if (hash(tx, ty, 7) > 0.82) {
    const x = 4 + Math.floor(hash(tx, ty, 8) * 22), y = 6 + Math.floor(hash(tx, ty, 9) * 20);
    const petal = ['#f4f0d8', '#f2d24a', '#e89ab8', '#b8a0f0'][Math.floor(hash(tx, ty, 10) * 4)];
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) px(g, petal, ox + x + dx, oy + y + dy);
    px(g, '#c88a20', ox + x, oy + y);
    px(g, '#2d6826', ox + x, oy + y + 2, 1, 2);
  }
  if (hash(tx, ty, 11) > 0.9) { // pebble
    const x = 3 + Math.floor(hash(tx, ty, 12) * 25), y = 4 + Math.floor(hash(tx, ty, 13) * 24);
    px(g, '#5c5f62', ox + x, oy + y + 1, 4, 2); px(g, '#8a8e92', ox + x + 1, oy + y, 2, 1); px(g, '#3a3c3e', ox + x, oy + y + 3, 4, 1);
  }
}

// ---------------------------------------------------------------- tall grass (animated tufts over a darker base)
const TUFT = ['#143814', '#1d4a1a', '#2a6224', '#3a7c30', '#4f9640', '#6cb456', '#8fd06f'];
/** One tuft: blades fanning out from a dark base, light tips, swaying with the wind. */
function tuft(g: Target, x: number, y: number, h: number, sway: number, seed: number) {
  for (let k = -3; k <= 3; k++) {
    const bh = h - Math.abs(k) * 2 - Math.floor(hash(seed, k, 3) * 2);
    if (bh < 3) continue;
    const lean = k * 0.75;
    for (let i = 0; i < bh; i++) {
      const f = i / bh;
      const bx = Math.round(x + lean * f * 2 + sway * f * f);
      const c = TUFT[Math.min(TUFT.length - 1, 1 + Math.floor(f * (TUFT.length - 1)) + (k < 0 ? 0 : -1 + (k === 0 ? 1 : 0)))];
      px(g, c, bx, y - i);
      if (i < bh * 0.45 && Math.abs(k) <= 1) px(g, TUFT[1], bx + 1, y - i); // thicker near the base
    }
  }
}
/** Where tall grass meets short grass, the dark base fades out (no hard rectangle). */
function tallGrassEdges(g: Target, ox: number, oy: number, tx: number, ty: number) {
  const open = (dx: number, dy: number) => neighbor(tx + dx, ty + dy) !== ',';
  const l = open(-1, 0), r = open(1, 0), u = open(0, -1), d = open(0, 1);
  if ((!l && !r && !u && !d) || !(g instanceof Pix)) return;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dist = Math.min(l ? x : 99, r ? S - 1 - x : 99, u ? y : 99, d ? S - 1 - y : 99);
    if (dist >= 7) continue;
    const k = (1 - dist / 7) * 0.28; // lighten back towards the normal grass
    const i = ((oy + y) * g.w + ox + x) * 4;
    g.data[i] = g.data[i] * (1 + k) + 6 * k;
    g.data[i + 1] = g.data[i + 1] * (1 + k) + 18 * k;
    g.data[i + 2] = g.data[i + 2] * (1 + k) + 4 * k;
  }
}

const WIND_PERIOD = (2 * Math.PI) / 1.9; // seconds (the wind below uses sin(t * 1.9 + ...))
const WIND_FRAMES = 6;
function tallGrassBlades(g: Target, ox: number, oy: number, tx: number, ty: number, t: number) {
  const wind = (row: number, i: number) => Math.sin(t * 1.9 + (tx * 32 + i * 9) * 0.07 + (ty * 3 + row) * 0.5) * 2.2;
  for (const [row, yb] of [[0, 12], [1, 22], [2, 32]] as const) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const x = ox + Math.floor((i + (row % 2) * 0.5) * (S / n) + hash(tx, ty * 7 + row, i) * 5);
      const h = 11 + Math.floor(hash(tx * 3 + row, ty, i) * 5);
      tuft(g, x, oy + yb, h, wind(row, i), tx * 97 + ty * 31 + row * 7 + i);
    }
  }
}

// ---------------------------------------------------------------- trees (canopy overflows above and to the sides)
interface Blob { x: number; y: number; r: number }
function treeCanopy(g: Target, ox: number, oy: number, tx: number, ty: number) {
  // clusters of leaves, back to front; the canopy reaches into the tile above
  const j = (i: number, a: number) => (hash(tx, ty, i) - 0.5) * a;
  const blobs: Blob[] = [
    { x: 16 + j(1, 3), y: -4 + j(2, 3), r: 15 },
    { x: 6 + j(3, 3), y: 4 + j(4, 2), r: 10 }, { x: 26 + j(5, 3), y: 4 + j(6, 2), r: 10 },
    { x: 9 + j(7, 3), y: -12 + j(8, 2), r: 10 }, { x: 23 + j(9, 3), y: -12 + j(10, 2), r: 10 },
    { x: 16 + j(11, 2), y: -18 + j(12, 2), r: 9 }, { x: 16 + j(13, 2), y: 6, r: 9 },
  ];
  const inside = (x: number, y: number) => {
    for (let i = blobs.length - 1; i >= 0; i--) { const b = blobs[i]; if ((x - b.x) ** 2 + (y - b.y) ** 2 <= b.r * b.r) return b; }
    return null;
  };
  for (let y = -30; y < 18; y++) for (let x = -8; x < 40; x++) {
    const b = inside(x + 0.5, y + 0.5);
    if (!b) continue;
    // light from the top-left: lighter on that side of every cluster, plus leafy noise
    const nx = (x - b.x) / b.r, ny = (y - b.y) / b.r;
    const lit = 0.5 - nx * 0.28 - ny * 0.42 + (noise(tx * S + x, ty * S + y, 3, 21) - 0.5) * 0.5 - (y + 30) * 0.004;
    const edge = !inside(x - 0.5, y + 0.5) || !inside(x + 1.5, y + 0.5) || !inside(x + 0.5, y - 0.5) || !inside(x + 0.5, y + 1.5);
    px(g, edge ? LEAVES[0] : ramp(LEAVES, lit, x + tx * 7, y + ty * 5), ox + x, oy + y);
  }
  // a few bright leaf highlights
  for (let i = 0; i < 10; i++) {
    const b = blobs[i % blobs.length];
    const x = Math.round(b.x - b.r * 0.4 + hash(tx, ty, 30 + i) * 5), y = Math.round(b.y - b.r * 0.5 + hash(tx, ty, 50 + i) * 4);
    if (inside(x, y)) px(g, '#8fd06f', ox + x, oy + y);
  }
}
function treeGround(g: Target, ox: number, oy: number, tx: number, ty: number) {
  grassBase(g, ox, oy, tx, ty, 0.12);
  // soft shadow on the ground
  for (let y = 18; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = ((x - 16) / 15) ** 2 + ((y - 26) / 6) ** 2;
    if (d < 1 && (x + y) % 2 === 0) px(g, 'rgba(0,0,0,0.35)', ox + x, oy + y);
  }
  // trunk with bark and roots
  for (let y = 10; y < 29; y++) for (let x = 12; x < 21; x++) {
    const v = 1 - Math.abs(x - 14.5) / 6 + (noise(x, ty * 40 + y * 3, 2, 31) - 0.5) * 0.5;
    px(g, ramp(BARK, v, x, y), ox + x, oy + y);
  }
  px(g, BARK[0], ox + 10, oy + 27, 3, 2); px(g, BARK[1], ox + 20, oy + 27, 3, 2); px(g, BARK[0], ox + 11, oy + 28, 11, 1);
}

// ---------------------------------------------------------------- water (depth, banks with mud and pebbles)
const isWater = (c: string) => c === '~' || c === 'g';
function waterDepth(tx: number, ty: number) {
  let up = 0, down = 0;
  while (up < 3 && isWater(neighbor(tx, ty - up - 1))) up++;
  while (down < 3 && isWater(neighbor(tx, ty + down + 1))) down++;
  return { up, down };
}
function water(g: Target, ox: number, oy: number, tx: number, ty: number, toxic: boolean) {
  const { up, down } = waterDepth(tx, ty);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const fromBank = Math.min(up * S + y, down * S + (S - y)) / (S * 1.5); // 0 at the banks, deeper in the middle
    const v = 0.85 - Math.min(1, fromBank) * 0.6 + (noise(wx, wy, 26, 41) - 0.5) * 0.25 + (noise(wx * 0.5, wy * 2, 6, 42) - 0.5) * 0.12;
    let c = ramp(WATER, v, wx, wy);
    if (toxic) c = ramp(['#1c3a12', '#24501a', '#2f6620', '#3d7d28', '#4f9632'], v + 0.1, wx, wy);
    px(g, c, ox + x, oy + y);
  }
  const bank = (top: boolean) => {
    // muddy lip with pebbles and a wet edge
    for (let x = 0; x < S; x++) {
      const h = 3 + Math.floor(noise(tx * S + x, top ? 1 : 2, 5, 43) * 4);
      for (let k = 0; k < h; k++) {
        const y = top ? k : S - 1 - k;
        px(g, k === h - 1 ? '#2a1d10' : ramp(DIRT, 0.35 - k * 0.06 + noise(tx * S + x, y, 3, 44) * 0.3, x, y), ox + x, oy + y);
      }
      if (hash(tx * S + x, top ? 3 : 4, 45) > 0.8) px(g, '#8a8578', ox + x, oy + (top ? h - 2 : S - h + 1));
    }
  };
  if (!isWater(neighbor(tx, ty - 1))) bank(true);
  if (!isWater(neighbor(tx, ty + 1))) bank(false);
}
function waterAnim(g: Target, ox: number, oy: number, tx: number, ty: number, t: number, toxic: boolean) {
  const top = !isWater(neighbor(tx, ty - 1)), bottom = !isWater(neighbor(tx, ty + 1));
  if (toxic) return; // the green stain is drawn later, over all the water (drawSludge32)
  // ripples drifting with the current
  for (let i = 0; i < 5; i++) {
    const y = 5 + Math.floor(hash(tx, ty, i + 60) * 22);
    const len = 3 + Math.floor(hash(tx, ty, i + 70) * 6);
    const x = Math.floor(((t * (6 + i * 1.5) + hash(tx, ty, i + 80) * 40 + tx * 32) % (S + 12)) - 6);
    if ((top && y < 8) || (bottom && y > 24)) continue;
    px(g, '#4f8fc8', ox + x, oy + y, len, 1);
    px(g, '#8cc0ee', ox + x + 1, oy + y, Math.max(1, len - 3), 1);
  }
  // moonlight glints
  for (let i = 0; i < 2; i++) {
    if (Math.sin(t * 2.6 + tx * 1.9 + ty * 2.7 + i * 2.1) < 0.88) continue;
    const x = 6 + Math.floor(hash(tx, ty, i + 90) * 20), y = 10 + Math.floor(hash(tx, ty, i + 95) * 12);
    px(g, '#e6f4ff', ox + x, oy + y, 2, 1); px(g, '#b0d4f4', ox + x - 1, oy + y, 1, 1); px(g, '#b0d4f4', ox + x + 2, oy + y, 1, 1);
  }
  // foam lapping at the banks
  const foam = (y: number) => {
    for (let x = 0; x < S; x += 1) if (Math.sin(t * 2.2 + (tx * S + x) * 0.45) > 0.35) px(g, (x + Math.floor(t * 3)) % 3 ? '#cfe4f6' : '#ffffff', ox + x, oy + y);
  };
  if (top) foam(7);
  if (bottom) foam(S - 8);
}

// ---------------------------------------------------------------- dirt path
function dirt(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = noise(wx, wy, 18, 51) * 0.5 + noise(wx, wy, 5, 52) * 0.35 + noise(wx, wy, 2, 53) * 0.15;
    px(g, ramp(DIRT, v, wx, wy), ox + x, oy + y);
  }
  for (let i = 0; i < 7; i++) { // gravel
    const x = Math.floor(hash(tx, ty, i + 200) * 30), y = Math.floor(hash(tx, ty, i + 210) * 30);
    px(g, '#b29a72', ox + x, oy + y, 2, 1); px(g, '#4a3420', ox + x, oy + y + 1, 2, 1);
  }
  // grass creeping over the edges, blade by blade
  const sides: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (const [dx, dy] of sides) {
    const n = neighbor(tx + dx, ty + dy);
    if (!isGrass(n) || n === 'C') continue; // the car is parked on the path
    for (let i = 0; i < S; i++) {
      const depth = 1 + Math.floor(noise(tx * S + i * (dy ? 1 : 0), ty * S + i * (dx ? 1 : 0), 4, 60 + dx * 2 + dy) * 6);
      for (let k = 0; k < depth; k++) {
        const c = k === depth - 1 ? '#24561f' : ramp(GRASS, 0.55 - k * 0.05, i, k);
        const x = dx === 0 ? i : dx < 0 ? k : S - 1 - k;
        const y = dy === 0 ? i : dy < 0 ? k : S - 1 - k;
        px(g, c, ox + x, oy + y);
      }
    }
  }
}

// ---------------------------------------------------------------- Adriana's car (parked on the path, seen from behind)
function car(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  for (let x = 2; x < 30; x++) if (x % 2 === 0) P('rgba(0,0,0,0.4)', x, 29, 1, 2); // shadow
  P('rgba(0,0,0,0.35)', 3, 28, 26, 2);
  P('#141416', 3, 22, 6, 8); P('#141416', 23, 22, 6, 8); // tires
  P('#2a2a2e', 4, 23, 4, 6); P('#2a2a2e', 24, 23, 4, 6);
  // roof and rear window (light from the top-left)
  P('#5a0f14', 5, 1, 22, 11); P('#a42028', 6, 1, 20, 10); P('#c8323a', 7, 1, 12, 2);
  P('#1c2a3a', 7, 4, 18, 7); P('#2e4660', 8, 5, 16, 5); P('#5a86ac', 9, 5, 4, 1); P('#14202c', 8, 9, 16, 1);
  // body
  P('#5a0f14', 0, 11, 32, 14);
  P('#8a1a20', 1, 11, 30, 12); P('#b52630', 1, 11, 30, 8); P('#d63a42', 2, 12, 18, 2); P('#e8646a', 3, 12, 8, 1);
  // taillights, trunk line, plate, bumper, exhaust
  P('#2a0a0c', 1, 14, 7, 5); P('#e0282c', 2, 15, 5, 3); P('#ff8a7a', 2, 15, 2, 1);
  P('#2a0a0c', 24, 14, 7, 5); P('#e0282c', 25, 15, 5, 3); P('#ff8a7a', 25, 15, 2, 1);
  P('#6a141a', 9, 14, 14, 1);
  P('#e8e8e0', 12, 17, 8, 3); P('#4a4a50', 13, 18, 6, 1);
  P('#3a3a40', 0, 22, 32, 2); P('#6a6a72', 1, 22, 30, 1);
  P('#2a2a2e', 22, 24, 3, 2);
}

// ---------------------------------------------------------------- factory facade, door, concrete, crates, pipe, planks
const BRICK = ['#3a2620', '#4a3027', '#583a2e', '#664335', '#744d3c'];
function brickWall(g: Target, ox: number, oy: number, tx: number, ty: number) {
  px(g, '#24180f', ox, oy, S, S); // mortar
  for (let row = 0; row < 4; row++) {
    const off = (row + ty * 4) % 2 ? 8 : 0;
    for (let k = -1; k < 3; k++) {
      const bx = k * 16 + off, by = row * 8;
      const tone = hash(tx * 9 + k, ty * 7 + row, 71);
      for (let y = 1; y < 7; y++) for (let x = 1; x < 15; x++) {
        const X = bx + x;
        if (X < 0 || X >= S) continue;
        const v = 0.25 + tone * 0.45 + (y === 1 ? 0.25 : y >= 5 ? -0.18 : 0) + (noise(tx * S + X, ty * S + by + y, 3, 72) - 0.5) * 0.3;
        px(g, ramp(BRICK, v, tx * S + X, ty * S + by + y), ox + X, oy + by + y);
      }
    }
  }
  // moss creeping up from the ground, drip stains, a rusty vent now and then
  const ground = !['W', 'D'].includes(neighbor(tx, ty + 1));
  if (ground) {
    for (let x = 0; x < S; x++) {
      const h = Math.floor(noise(tx * S + x, 5, 4, 73) * 9);
      for (let y = 0; y < h; y++) if (hash(tx * S + x, y, 74) > 0.35) px(g, y < 2 ? '#2f5a26' : '#3d6e30', ox + x, oy + S - 1 - y);
    }
    px(g, 'rgba(0,0,0,0.35)', ox, oy + S - 3, S, 3);
  }
  if (hash(tx, ty, 75) > 0.6) {
    const x = 4 + Math.floor(hash(tx, ty, 76) * 22);
    for (let y = 0; y < 20; y++) if ((y + x) % 3) px(g, 'rgba(20,12,6,0.35)', ox + x + (y > 12 ? 1 : 0), oy + y);
  }
  if (hash(tx, ty, 77) > 0.85 && !ground) {
    px(g, '#1a1a1e', ox + 9, oy + 9, 14, 10); px(g, '#4a4e54', ox + 10, oy + 10, 12, 8);
    for (let y = 11; y < 17; y += 2) px(g, '#22252a', ox + 10, oy + y, 12, 1);
    px(g, '#7a4a20', ox + 20, oy + 17, 2, 4);
  }
}
function door(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('#24180f', 0, 0, S, S);
  P('#2a2e34', 1, 0, 30, 32); P('#4a5058', 2, 0, 28, 1); // metal frame
  P('#3a2414', 3, 1, 26, 30);
  for (let i = 0; i < 6; i++) { // planks
    const x = 4 + i * 4;
    P(i % 2 ? '#6a4424' : '#7c522c', x, 2, 3, 29);
    P('#8f6236', x, 2, 1, 29);
    for (let y = 6; y < 30; y += 9) P('#4a2e16', x + 1, y, 1, 2); // knots
  }
  P('#3a2414', 15, 2, 2, 29); // gap between the two leaves
  P('#5a3a1e', 3, 8, 26, 2); P('#5a3a1e', 3, 22, 26, 2); // braces
  P('#6a3a1a', 3, 7, 3, 4); P('#6a3a1a', 3, 21, 3, 4); P('#9a5a2a', 4, 8, 1, 1); P('#9a5a2a', 4, 22, 1, 1); // rusty hinges
  P('#c8a030', 20, 15, 3, 3); P('#f0d060', 20, 15, 1, 1); // handle
  P('#1a1a1e', 0, 30, 32, 2); P('#5a5e64', 1, 30, 30, 1); // step
}
function concrete(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = 0.45 + (noise(wx, wy, 14, 81) - 0.5) * 0.35 + (noise(wx, wy, 3, 82) - 0.5) * 0.2;
    px(g, ramp(['#4a484c', '#58565b', '#67656a', '#76747a', '#85838a'], v, wx, wy), ox + x, oy + y);
  }
  let x = 6 + Math.floor(hash(tx, ty, 83) * 18), y = 2;
  for (let k = 0; k < 26; k++) { px(g, '#36343a', ox + x, oy + y); y++; x += hash(tx, ty, 84 + k) > 0.5 ? 1 : -1; if (x < 1 || x > 30 || y > 30) break; }
  for (let i = 0; i < 3; i++) { // weeds in the cracks
    const wx = 3 + Math.floor(hash(tx, ty, 90 + i) * 26), wy = 8 + Math.floor(hash(tx, ty, 95 + i) * 20);
    px(g, '#3a7030', ox + wx, oy + wy - 2, 1, 3); px(g, '#4d9040', ox + wx + 1, oy + wy - 1, 1, 2); px(g, '#2a5222', ox + wx - 1, oy + wy, 3, 1);
  }
}
function crate(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('rgba(0,0,0,0.35)', 4, 28, 26, 3);
  P('#2e1a0c', 2, 3, 28, 26);
  for (let y = 4; y < 28; y += 6) { P('#7c522c', 3, y, 26, 5); P('#9a6a3a', 3, y, 26, 1); P('#5e3a1e', 3, y + 4, 26, 1); }
  P('#4a2e16', 3, 4, 3, 24); P('#4a2e16', 26, 4, 3, 24); // side braces
  for (let i = 0; i < 20; i++) { const k = 6 + i; P('#5a3a1e', k, 4 + Math.floor(i * 1.2), 2, 1); } // diagonal brace
  for (const [x, y] of [[4, 5], [27, 5], [4, 26], [27, 26]]) P('#b8b8b0', x, y); // nails
}
function pipe(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('rgba(0,0,0,0.3)', 22, 0, 4, S);
  P('#24282e', 6, 0, 20, S); P('#4a525a', 7, 0, 18, S); P('#6a747e', 9, 0, 4, S); P('#8a949e', 10, 0, 1, S); P('#353b42', 21, 0, 4, S);
  P('#24282e', 4, 12, 24, 5); P('#5a626c', 5, 12, 22, 1); P('#3a4048', 5, 13, 22, 3); // flange
  for (const x of [7, 15, 23]) P('#9aa4ae', x, 14);
  for (let y = 18; y < 30; y++) if (y % 3) P('#7a4a20', 16 + (y % 2), y); // rust run
  P('#4a8a2a', 12, 28, 6, 2); P('#7fd04a', 13, 29, 3, 1); // sludge dripping out
}
/** Green sewage pouring out of the pipe's mouth into the river. */
function pipeStream(g: Target, ox: number, oy: number, t: number) {
  px(g, '#24282e', ox + 9, oy + 24, 14, 4); px(g, '#0c1008', ox + 11, oy + 25, 10, 3); // pipe mouth
  for (let y = 27; y < 33; y++) {
    const w = 8 + (y - 27);
    for (let x = 0; x < w; x++) {
      const k = (y * 3 + x * 7 + Math.floor(t * 14)) % 9;
      px(g, k < 2 ? '#d8ff9a' : k < 5 ? '#8fd84e' : '#5aa830', ox + 16 - w / 2 + x, oy + y);
    }
  }
}
function planks(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('#3a2414', 0, 0, S, S);
  for (let i = 0; i < 4; i++) { P(i % 2 ? '#6a4424' : '#7a5230', 1, i * 8 + 1, 30, 6); P('#8f6236', 1, i * 8 + 1, 30, 1); P('#2a1a0c', 6 + i * 5, i * 8 + 3, 1, 1); P('#2a1a0c', 24 - i * 3, i * 8 + 4, 1, 1); }
}

// ---------------------------------------------------------------- objects in high detail (sign, oil lamp)
const OBJECTS32 = new Set(['sign', 'oil_lamp', 'item', 'paper', 'flashlight', 'batteries', 'switch', 'eyes', 'metal_door', 'debris', 'monster']);
export function hasObject32(kind: string) { return OBJECTS32.has(kind); }

/** Small pre-drawn images (shadows, flasks...), made once and stamped every frame instead of drawn pixel by pixel. */
const stamps = new Map<string, HTMLCanvasElement>();
function cachedStamp(key: string, w: number, h: number, paint: (g: G) => void) {
  let c = stamps.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d')!);
    stamps.set(key, c);
  }
  return c;
}

/** Soft elliptical shadow on the ground. */
function shadow(g: Target, cx: number, cy: number, rx: number, ry: number, a = 0.35) {
  const paint = (t: Target, ox: number, oy: number) => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 < 1) px(t, `rgba(0,0,0,${a})`, ox + x, oy + y);
  };
  if (g instanceof Pix) { paint(g, cx, cy); return; }
  g.drawImage(cachedStamp(`shadow|${rx}|${ry}|${a}`, rx * 2 + 1, ry * 2 + 1, (c) => paint(c, rx, ry)), cx - rx, cy - ry);
}
/** The blinking yellow "+" that marks required items. */
function sparkle(g: Target, x: number, y: number, t: number, phase = 0) {
  const k = Math.sin(t * 5 + phase);
  if (k < 0.2) return;
  const c = k > 0.7 ? '#fffbd0' : '#fff0a0';
  px(g, c, x - 3, y, 7, 1); px(g, c, x, y - 3, 1, 7); px(g, '#ffffff', x, y, 1, 1);
  if (k > 0.7) { px(g, '#fff0a0', x - 1, y - 1, 3, 3); px(g, '#ffffff', x, y, 1, 1); }
}

/** Pixel-art miniature of a species, made from its real artwork (so the map shows the actual monster). */
const minis = new Map<string, HTMLCanvasElement | null>();
function speciesMini(id: string): HTMLCanvasElement | null {
  if (minis.has(id)) return minis.get(id)!;
  minis.set(id, null);
  const sp = SPECIES[id];
  if (!sp) return null;
  const img = new Image();
  img.onload = () => {
    const N = 40;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    const k = Math.min((N - 2) / img.width, (N - 2) / img.height);
    const w = img.width * k, h = img.height * k;
    if (sp.facesRight) { g.translate(N, 0); g.scale(-1, 1); } // they face Adriana, who comes from the left
    g.drawImage(img, (N - w) / 2, N - 1 - h, w, h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    // crisp pixel edges: no half-transparent pixels, and a dark outline around the shape
    const d = g.getImageData(0, 0, N, N);
    const solid = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) solid[i] = d.data[i * 4 + 3] > 120 ? 1 : 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      if (solid[y * N + x]) { d.data[i + 3] = 255; continue; }
      // outline around the original shape (not around pixels already turned into outline)
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < N && Y < N && solid[Y * N + X] === 1; });
      if (edge) { d.data[i] = 14; d.data[i + 1] = 10; d.data[i + 2] = 20; d.data[i + 3] = 255; } else d.data[i + 3] = 0;
    }
    g.putImageData(d, 0, 0);
    minis.set(id, c);
  };
  img.src = sp.img;
  return null;
}

const FLASK = {
  antidote: { dark: '#0f4a1c', base: '#239a3a', light: '#56d45a', top: '#a8f498', glow: '90,230,110' },
  heal: { dark: '#5e0a14', base: '#c01c2a', light: '#ee4a4a', top: '#ff9a88', glow: '255,80,80' },
};
/** Glow around a flask, at full strength (the caller fades it with globalAlpha). */
function flaskGlow(g: G, which: keyof typeof FLASK) {
  for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) {
    const d = Math.hypot(x, y * 1.1);
    if (d < 11 && d > 7.5) px(g, `rgba(${FLASK[which].glow},${((11 - d) / 3.5).toFixed(3)})`, 16 + x, 20 + y);
  }
}
/** Glass flask with a cork, filled a bit above the middle (drawn once per liquid color). */
function flask(g: G, which: keyof typeof FLASK) {
  const L = FLASK[which];
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, x, y, w, h);
  const cx = 16, cy = 20, r = 8, level = cy - 2;
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x + 0.5, y + 0.5);
    if (d > r) continue;
    const X = cx + x, Y = cy + y;
    if (d > r - 1.2) { P('#1a1420', X, Y); continue; } // outline
    if (Y < level) { P((x + y) < -6 ? 'rgba(235,250,255,0.55)' : 'rgba(170,210,225,0.28)', X, Y); continue; } // empty glass
    const shade = (x + 0.5) * 0.55 + (y + 0.5) * 0.45; // light from the upper left
    P(Y === level ? L.top : shade > 3.2 ? L.dark : shade < -2.2 ? L.light : L.base, X, Y);
  }
  P('#1a1420', 12, 4, 8, 1); P('#1a1420', 12, 4, 1, 9); P('#1a1420', 19, 4, 1, 9); // neck outline
  P('rgba(170,210,225,0.3)', 13, 8, 6, 5); P('rgba(235,250,255,0.6)', 14, 8, 1, 4); // neck glass
  P('#1a1420', 11, 7, 10, 2); P('#c8dce4', 12, 7, 8, 1); P('#7a9aa8', 12, 8, 8, 1); // lip
  P('#4a2c12', 13, 2, 6, 5); P('#9a6a38', 13, 2, 6, 1); P('#7a4e24', 13, 3, 6, 3); P('#b88850', 14, 3, 1, 2); P('#2a1608', 12, 2, 1, 5); P('#2a1608', 19, 2, 1, 5); P('#2a1608', 13, 1, 6, 1); // cork
  P('#ffffff', 11, 15, 1, 2); P('#ffffff', 12, 14, 1, 1); P('rgba(255,255,255,0.7)', 11, 21, 1, 3); // glass shine
}

export interface Object32Extra { active?: boolean; tx?: number; ty?: number; id?: string; item?: string }

/** Draws an object at screen pixel (sx, sy) of the 2× canvas (it may reach above its tile). */
export function drawObject32(g: G, kind: string, sx: number, sy: number, t: number, extra: Object32Extra = {}) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, sx + x, sy + y, w, h);
  if (kind === 'monster') {
    const mini = speciesMini(extra.id ?? '');
    const b = Math.round(Math.sin(t * 2.2 + sx) * 1.5);
    shadow(g, sx + 16, sy + 29, 14, 3, 0.4);
    if (mini) g.drawImage(mini, sx - 4, sy - 10 + b);
    return;
  }
  if (kind === 'item') { // glass flask: red liquid for Cura, green for Antídoto
    const b = Math.round(Math.sin(t * 3) * 1.5);
    const which = extra.item === 'antidote' ? 'antidote' : 'heal';
    shadow(g, sx + 16, sy + 29, 8, 2, 0.35);
    const pulse = 0.1 + 0.05 * Math.sin(t * 2.5);
    g.globalAlpha = pulse; // faint glow of the liquid
    g.drawImage(cachedStamp(`flask-glow|${which}`, 32, 32, (c) => flaskGlow(c, which)), sx, sy + b);
    g.globalAlpha = 1;
    g.drawImage(cachedStamp(`flask|${which}`, 32, 32, (c) => flask(c, which)), sx, sy + b);
    const L = FLASK[which], cx = 16, cy = 20 + b, level = cy - 2;
    for (let i = 0; i < 3; i++) { // bubbles rising in the liquid
      const k = (t * 0.7 + i * 0.37) % 1;
      const by = Math.round(cy + 6 - k * 7), bx = cx - 3 + i * 3 + Math.round(Math.sin(t * 3 + i) * 0.6);
      if (by > level) P(L.top, bx, by);
    }
    sparkle(g, sx + 27, sy + 6, t);
    return;
  }
  if (kind === 'paper') { // folder with documents
    shadow(g, sx + 16, sy + 26, 11, 2, 0.3);
    P('#6a5428', 5, 11, 22, 15); P('#c8a85a', 6, 12, 20, 13); P('#dcc078', 6, 12, 20, 1); // folder
    P('#f4f0e0', 8, 9, 16, 12); P('#e0dccc', 9, 10, 15, 11); // sheets sticking out
    for (let y = 12; y < 19; y += 2) P('#8a8478', 10, y, 9 + ((y * 3) % 5), 1);
    P('#b02424', 18, 12, 4, 2); // stamp
    P('#a88a48', 6, 18, 20, 7); P('#c8a85a', 6, 18, 20, 1);
    sparkle(g, sx + 27, sy + 5, t);
    return;
  }
  if (kind === 'flashlight') { // lying on the floor
    shadow(g, sx + 16, sy + 26, 13, 2, 0.35);
    P('#111111', 3, 14, 19, 10); P('#d8a820', 4, 15, 17, 8); P('#f4d060', 4, 15, 17, 2); P('#a07a10', 4, 21, 17, 2);
    for (let x = 6; x < 18; x += 3) P('#a07a10', x, 17, 1, 4); // grip
    P('#c02828', 11, 13, 4, 2); // button
    P('#111111', 21, 12, 9, 14); P('#a8b0b8', 22, 13, 7, 12); P('#e8f0f4', 22, 13, 7, 2); P('#6a7278', 22, 23, 7, 2);
    P('#fff6c0', 29, 15, 2, 8); P('#ffffff', 29, 16, 1, 2); // lens
    sparkle(g, sx + 5, sy + 6, t);
    return;
  }
  if (kind === 'batteries') { // two AA batteries standing up
    shadow(g, sx + 16, sy + 28, 10, 2, 0.3);
    for (const dx of [8, 18]) {
      P('#0c0c0c', dx - 1, 8, 8, 20); P('#2a2a2e', dx, 9, 6, 18); P('#4a4a50', dx, 9, 1, 18);
      P('#c87a22', dx, 9, 6, 5); P('#f0b050', dx, 9, 1, 5); // copper top
      P('#c0c4c8', dx + 2, 6, 2, 3); P('#ffffff', dx + 2, 6, 1, 1); // positive terminal
      P('#6a6a70', dx, 25, 6, 2); P('#e8e8e8', dx + 1, 16, 4, 1); // bottom, label line
    }
    sparkle(g, sx + 28, sy + 5, t, 1);
    return;
  }
  if (kind === 'switch') { // pillar with the light switch panel
    const on = !!extra.active;
    shadow(g, sx + 16, sy + 30, 12, 3, 0.4);
    P('#18181c', 5, 23, 22, 8); P('#3a3a42', 6, 24, 20, 2); P('#2a2a30', 6, 26, 20, 4); // base
    P('#18181c', 11, 6, 10, 18); P('#4a4a54', 12, 6, 7, 18); P('#6a6a76', 12, 6, 2, 18); // column
    P('#0e0e12', 3, -13, 26, 22); P('#26262c', 4, -12, 24, 20); // panel
    for (let i = 0; i < 12; i++) P(i % 2 ? '#141418' : '#e8c030', 4 + i * 2, -12, 2, 3); // warning stripes
    P('#d8d2c0', 10, -6, 12, 12); P('#f0eada', 10, -6, 12, 1); P('#9a9484', 10, 5, 12, 1); // switch plate
    P('#3a3830', 14, on ? -4 : 0, 4, 6); P(on ? '#8a8676' : '#5a5648', 14, on ? -4 : 0, 4, 1); // lever (up = on)
    const blink = !on && Math.sin(t * 5) > 0;
    P('#0e0e12', 24, -9, 4, 5); P(on ? '#3ad060' : blink ? '#ff4040' : '#601818', 25, -8, 2, 3); // light
    return;
  }
  if (kind === 'eyes') { // just the eyes, glowing in the dark
    if (Math.sin(t * 0.9) > 0.92) return; // blink
    for (const ex of [6, 20]) {
      for (let y = -4; y <= 4; y++) for (let x = -6; x <= 6; x++) if ((x / 6) ** 2 + (y / 4) ** 2 < 1) px(g, 'rgba(255,40,40,0.22)', sx + ex + 3 + x, sy + 14 + y);
      P('#7a0a0a', ex, 12, 7, 4); P('#ff3030', ex + 1, 12, 5, 4); P('#ff8a7a', ex + 1, 12, 2, 1);
      P('#1a0000', ex + 3, 12, 1, 4); // slit pupil
    }
    return;
  }
  if (kind === 'metal_door') { // reinforced door at the back of the basement
    const on = !!extra.active;
    P('#14161a', 0, 0, 32, 32); P('#3a4048', 2, 0, 28, 31); P('#5a626c', 3, 1, 26, 1);
    for (let y = 2; y < 30; y++) P(ramp(['#4a525c', '#58616c', '#66707c'], 0.6 - y * 0.012, sx, y), 3, y, 26, 1);
    P('#2a2e34', 15, 1, 2, 30); // seam between the two leaves
    for (const [x, y] of [[5, 4], [26, 4], [5, 14], [26, 14], [5, 25], [26, 25]]) { P('#8a929c', x, y); P('#2a2e34', x, y + 1); } // rivets
    P('#2a2e34', 9, 10, 14, 14); P('#7a848e', 10, 11, 12, 12); P('#2a2e34', 15, 11, 2, 12); P('#2a2e34', 10, 16, 12, 2); // wheel
    for (let x = 3; x < 29; x += 4) { P('#c8a020', x, 27, 2, 3); P('#1a1a1a', x + 2, 27, 2, 3); } // warning stripes
    P(on ? '#3ad060' : Math.sin(t * 4) > 0 ? '#e03030' : '#801818', 23, 5, 4, 4);
    return;
  }
  if (kind === 'debris') { // fallen box, barrel or piece of pipe, picked by the position on the map
    const type = Math.floor(hash(extra.tx ?? 0, extra.ty ?? 0, 7) * 3);
    shadow(g, sx + 16, sy + 28, 14, 3, 0.4);
    if (type === 0) {
      crate(g, sx, sy);
      P('#1a0e06', 18, 3, 7, 5); P('#3a2412', 20, 4, 4, 3); // broken corner
    } else if (type === 1) {
      P('#14201a', 6, 3, 20, 25); P('#2e4a34', 7, 4, 18, 23); P('#4a6e50', 9, 4, 5, 23); P('#1e3226', 21, 4, 4, 23);
      P('#14201a', 6, 9, 20, 2); P('#14201a', 6, 20, 20, 2);
      P('#c8b020', 12, 12, 8, 6); P('#1a1a1a', 15, 13, 2, 4); // hazard label
      P('#7adf2a', 18, 25, 6, 3); P('#b8ff70', 19, 25, 2, 1); // leak
    } else {
      P('#24282e', 0, 11, 32, 12); P('#4a525a', 0, 12, 32, 10); P('#7a848e', 0, 13, 32, 2); P('#353b42', 0, 19, 32, 3);
      P('#24282e', 9, 9, 4, 16); P('#5a626c', 9, 9, 1, 16); P('#7a4a20', 22, 15, 4, 3);
    }
    return;
  }
  if (kind === 'sign') {
    P('rgba(0,0,0,0.3)', 10, 29, 14, 2);
    P('#2a1a0c', 14, 14, 4, 17); P('#5e3a1e', 15, 14, 2, 17); // post
    P('#2a1a0c', 2, 2, 28, 15);
    P('#7a5230', 3, 3, 26, 13); P('#9a6a3a', 3, 3, 26, 1); P('#5e3a1e', 3, 15, 26, 1);
    for (let y = 6; y < 14; y += 3) P('#3a2414', 6, y, 12 + ((y * 7) % 9), 1); // faded letters
    P('#c8c0a0', 22, 4, 5, 4); P('#8a8470', 22, 7, 5, 1); // newer sticker
  } else if (kind === 'oil_lamp') {
    P('rgba(0,0,0,0.35)', 9, 28, 14, 2);
    P('#1a1410', 12, 4, 8, 2); P('#1a1410', 11, 5, 1, 3); P('#1a1410', 20, 5, 1, 3); // handle
    P('#1a1410', 10, 8, 12, 4); P('#6a4a28', 11, 8, 10, 2); P('#8a6a38', 11, 8, 10, 1); // cap
    P('#1a1410', 10, 12, 12, 12);
    P('rgba(255,214,140,0.6)', 11, 12, 10, 11); // glass
    P('#2a1e14', 15, 12, 2, 11); // frame bar
    const fl = Math.sin(t * 13) > 0 ? 1 : 0, sw = Math.sin(t * 7) > 0.5 ? 1 : 0;
    P('#ff9a30', 14 + sw, 15 - fl, 3, 5 + fl); P('#ffd060', 15 + sw, 16 - fl, 1, 4 + fl); P('#fff6d0', 15, 19, 1, 1); // flame
    P('#1a1410', 8, 24, 16, 4); P('#7a5a30', 9, 24, 14, 2); P('#a07a40', 9, 24, 14, 1); // base
  }
}

// ---------------------------------------------------------------- fireflies (soft round glow instead of a square)
export function drawFireflies32(g: G, list: { x: number; y: number; glow: number }[]) {
  for (const f of list) {
    if (f.glow < 0.1) continue;
    const x = Math.round(f.x), y = Math.round(f.y);
    const gr = g.createRadialGradient(x, y, 0, x, y, 9);
    gr.addColorStop(0, `rgba(220,255,140,${0.45 * f.glow})`);
    gr.addColorStop(1, 'rgba(220,255,140,0)');
    g.fillStyle = gr;
    g.fillRect(x - 9, y - 9, 18, 18);
    px(g, `rgba(250,255,200,${f.glow})`, x - 1, y, 3, 1);
    px(g, `rgba(250,255,200,${f.glow})`, x, y - 1, 1, 3);
  }
}

// ---------------------------------------------------------------- factory roof (corrugated metal, seen above the facade)
function roof(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const ridge = [0.75, 0.55, 0.3, 0.45][wx & 3]; // corrugation
    const v = ridge * 0.6 + (noise(wx, wy, 9, 101) - 0.5) * 0.25 + 0.1;
    let c = ramp(['#1e2024', '#2a2d33', '#373b42', '#464b53', '#575d66'], v, wx, wy);
    if (noise(wx, wy, 7, 102) > 0.68 && (wx & 3) !== 0) c = ramp(['#4a2a14', '#6a3a1a', '#8a4e22'], noise(wx, wy, 3, 103), wx, wy); // rust
    px(g, c, ox + x, oy + y);
  }
  if (neighbor(tx, ty + 1) === 'W' || neighbor(tx, ty + 1) === 'D') { // gutter along the edge, with rust running down
    px(g, '#14161a', ox, oy + S - 4, S, 4); px(g, '#4a4e56', ox, oy + S - 4, S, 1);
    for (let x = 2; x < S; x += 9) if (hash(tx, x, 104) > 0.5) px(g, '#6a3a1a', ox + x, oy + S - 3, 2, 3);
  }
}

// ---------------------------------------------------------------- factory interior
const FLOOR = ['#26252a', '#2e2d33', '#36353c', '#3f3e45', '#48474f'];
const FLOOR_DAMP = ['#171b19', '#1d2220', '#242a27', '#2b322e', '#333b36']; // basement: wet, greenish concrete
/** Basement variant of the interior (wet floors, raw slimy walls); set while painting a basement map. */
let damp = false;
const isWall = (c: string) => c === 'w' || c === 'x' || c === '';
/** Shadow cast on the floor by the walls above and to the left. */
function wallShadow(g: Target, ox: number, oy: number, tx: number, ty: number) {
  if (isWall(neighbor(tx, ty - 1))) for (let y = 0; y < 9; y++) px(g, `rgba(0,0,0,${(0.5 * (1 - y / 9)).toFixed(3)})`, ox, oy + y, S, 1);
  if (isWall(neighbor(tx - 1, ty))) for (let x = 0; x < 5; x++) px(g, `rgba(0,0,0,${(0.3 * (1 - x / 5)).toFixed(3)})`, ox + x, oy, 1, S);
}
function floor(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = 0.5 + (noise(wx, wy, 30, 111) - 0.5) * 0.4 + (noise(wx, wy, 6, 112) - 0.5) * 0.2 + (hash(wx, wy, 113) - 0.5) * 0.08;
    // basement: wet patches reflecting a little (lighter, bluish) and slime in the corners
    if (damp && noise(wx, wy, 11, 119) > 0.66) { px(g, ramp(['#24302e', '#2c3a38', '#364644'], v, wx, wy), ox + x, oy + y); continue; }
    px(g, ramp(damp ? FLOOR_DAMP : FLOOR, v, wx, wy), ox + x, oy + y);
  }
  // big slabs (2×2 tiles): seams with a lit edge
  if (tx % 2 === 0) { px(g, '#1a191d', ox, oy, 1, S); px(g, '#4e4d55', ox + 1, oy, 1, S); }
  if (ty % 2 === 0) { px(g, '#1a191d', ox, oy, S, 1); px(g, '#4e4d55', ox, oy + 1, S, 1); }
  // oil stains: irregular, translucent (shaped by noise, they cross tile edges naturally)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = noise(tx * S + x, ty * S + y, 9, 114);
    if (n > 0.8) px(g, `rgba(8,8,12,${((n - 0.8) * 1.6).toFixed(3)})`, ox + x, oy + y);
  }
  if (hash(tx, ty, 118) > 0.7) { const x = 4 + hash(tx, ty, 119) * 20, y = 6 + hash(tx, ty, 120) * 20; px(g, 'rgba(255,255,255,0.06)', ox + x, oy + y, 7, 1); } // scuff
  wallShadow(g, ox, oy, tx, ty);
}
function damagedFloor(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = 0.32 + (noise(wx, wy, 14, 121) - 0.5) * 0.4 + (noise(wx, wy, 3, 122) - 0.5) * 0.25;
    px(g, ramp(damp ? FLOOR_DAMP : FLOOR, v, wx, wy), ox + x, oy + y);
  }
  // cracks: from a random edge, wandering diagonally, sometimes branching; moss in some of them
  const n = Math.floor(hash(tx, ty, 123) * 3);
  for (let c = 0; c < n; c++) {
    const edge = Math.floor(hash(tx, ty, 124 + c) * 4);
    let x = edge === 1 ? 31 : edge === 3 ? 0 : 2 + hash(tx, ty, 126 + c) * 28;
    let y = edge === 0 ? 0 : edge === 2 ? 31 : 2 + hash(tx, ty, 127 + c) * 28;
    let dx = edge === 1 ? -1 : edge === 3 ? 1 : hash(tx, ty, 128 + c) > 0.5 ? 1 : -1;
    let dy = edge === 0 ? 1 : edge === 2 ? -1 : hash(tx, ty, 129 + c) > 0.5 ? 1 : -1;
    const len = 10 + Math.floor(hash(tx, ty, 131 + c) * 18);
    for (let k = 0; k < len; k++) {
      if (x < 0 || x > 31 || y < 0 || y > 31) break;
      px(g, '#121115', ox + x, oy + y);
      if (hash(tx * 9 + k, ty, 132 + c) > 0.85) px(g, '#2e4a24', ox + x, oy + y + 1);
      if (k === 6 && hash(tx, ty, 133 + c) > 0.5) { for (let j = 1; j < 6; j++) px(g, '#18171b', ox + x + j * -dx, oy + y + j); } // branch
      const r = hash(tx * 3 + k, ty * 5, 134 + c);
      if (r < 0.45) x += dx; else if (r < 0.9) y += dy; else { x += dx; y += dy; }
      if (hash(tx + k, ty, 135 + c) > 0.92) dx = -dx;
    }
  }
  for (let i = 0; i < 5; i++) { // rubble
    const x = Math.floor(hash(tx, ty, 130 + i) * 28), y = Math.floor(hash(tx, ty, 135 + i) * 28), w = 2 + Math.floor(hash(tx, ty, 140 + i) * 3);
    px(g, '#4a4950', ox + x, oy + y, w, 2); px(g, '#5c5b63', ox + x, oy + y, w - 1, 1); px(g, '#141317', ox + x, oy + y + 2, w, 1);
  }
  if (hash(tx, ty, 145) > 0.82) { // puddle
    const cx = 16, cy = 18;
    for (let y = -4; y <= 4; y++) for (let x = -9; x <= 9; x++) if ((x / 9) ** 2 + (y / 4) ** 2 < 1) px(g, y < -1 ? '#3a4a5a' : '#1e262e', ox + cx + x, oy + cy + y);
  }
  wallShadow(g, ox, oy, tx, ty);
}
/** Interior wall: its face (painted concrete blocks) where there's floor below, otherwise the top seen from above. */
function interiorWall(g: Target, ox: number, oy: number, tx: number, ty: number) {
  const face = !isWall(neighbor(tx, ty + 1));
  if (!face) {
    // rough concrete slab seen from above, with a few pebbles and a faint grid of formwork marks
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const wx = tx * S + x, wy = ty * S + y;
      let v = 0.45 + (noise(wx, wy, 8, 151) - 0.5) * 0.4 + (hash(wx, wy, 158) - 0.5) * 0.18;
      if (wx % 24 === 0 || wy % 24 === 0) v -= 0.12;
      px(g, ramp(['#1c1a22', '#24222b', '#2c2934', '#34313d', '#3c3946'], v, wx, wy), ox + x, oy + y);
    }
    for (let i = 0; i < 3; i++) { const x = Math.floor(hash(tx, ty, 159 + i) * 30), y = Math.floor(hash(tx, ty, 162 + i) * 30); px(g, '#4a4656', ox + x, oy + y, 2, 1); px(g, '#121016', ox + x, oy + y + 1, 2, 1); }
    if (!isWall(neighbor(tx, ty - 1))) { px(g, '#5a5670', ox, oy, S, 2); px(g, '#3e3a4e', ox, oy + 2, S, 1); }
    if (!isWall(neighbor(tx - 1, ty))) px(g, '#4a4660', ox, oy, 2, S);
    if (!isWall(neighbor(tx + 1, ty))) px(g, '#121018', ox + S - 2, oy, 2, S);
    return;
  }
  if (damp) {
    // raw concrete blocks, wet, with green slime running down from the top
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const wx = tx * S + x, wy = ty * S + y;
      let v = 0.5 + (noise(wx, wy, 9, 191) - 0.5) * 0.35;
      const row = Math.floor(y / 8), bx = (x + (row % 2 ? 8 : 0) + tx * 32) % 16;
      if (y % 8 === 0 || bx === 0) v -= 0.3; else if (y % 8 === 1) v += 0.15;
      let c = ramp(['#161a18', '#1d2220', '#252b28', '#2e3531', '#373f3a'], v, wx, wy);
      const slime = noise(wx, 0, 4, 192) * 34 - y; // streaks hanging from the top
      if (slime > 8) c = ramp(['#1c3216', '#25441c', '#305a22', '#3d7028'], 0.4 + (slime - 8) * 0.03 + (hash(wx, wy, 193) - 0.5) * 0.3, wx, wy);
      px(g, c, ox + x, oy + y);
    }
    px(g, '#0e110f', ox, oy + S - 4, S, 4); px(g, '#2a332e', ox, oy + S - 4, S, 1);
    return;
  }
  // two-tone industrial paint: green below, grey above, blocks showing through
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const lower = y >= 15;
    const pal = lower ? ['#1e2a22', '#26352a', '#2e4032', '#38503c'] : ['#3a3844', '#46444f', '#52505c', '#5e5c68'];
    let v = 0.5 + (noise(wx, wy, 10, 152) - 0.5) * 0.3;
    const row = Math.floor(y / 8), bx = (x + (row % 2 ? 8 : 0) + tx * 32) % 16;
    if (y % 8 === 0) v -= 0.35; else if (y % 8 === 1) v += 0.2; // mortar and lit top of each course
    if (bx === 0) v -= 0.3;
    if (noise(wx, wy, 5, 153) > 0.74) v -= 0.25; // peeling paint
    px(g, ramp(pal, v, wx, wy), ox + x, oy + y);
  }
  px(g, '#8a7a30', ox, oy + 14, S, 1); // yellow stripe between the two colors
  px(g, '#14161a', ox, oy + S - 4, S, 4); px(g, '#2a2c32', ox, oy + S - 4, S, 1); // baseboard
  if (hash(tx, ty, 154) > 0.55) { const x = 3 + Math.floor(hash(tx, ty, 155) * 24); for (let y = 2; y < 26; y++) if ((y + x) % 3) px(g, 'rgba(10,8,6,0.3)', ox + x + (y > 16 ? 1 : 0), oy + y); }
  if (hash(tx, ty, 156) > 0.8) for (let y = 18; y < 28; y++) for (let x = 0; x < 9; x++) if (hash(tx * S + x, ty * S + y, 157) > 0.5) px(g, 'rgba(70,110,50,0.45)', ox + 2 + x, oy + y);
}
function doorway(g: Target, ox: number, oy: number, tx: number, ty: number) {
  floor(g, ox, oy, tx, ty);
  px(g, '#1a1c20', ox, oy, 4, S); px(g, '#4a4e56', ox + 1, oy, 1, S); // metal frame
  px(g, '#1a1c20', ox + S - 4, oy, 4, S); px(g, '#4a4e56', ox + S - 3, oy, 1, S);
  px(g, '#2a2c32', ox + 4, oy + S - 3, S - 8, 3); px(g, '#5a5e66', ox + 4, oy + S - 3, S - 8, 1); // threshold
  for (let y = 0; y < 8; y++) px(g, `rgba(0,0,0,${(0.45 * (1 - y / 8)).toFixed(3)})`, ox + 4, oy + y, S - 8, 1);
}
function desk(g: Target, ox: number, oy: number, tx: number, ty: number, sheet: boolean) {
  floor(g, ox, oy, tx, ty);
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('rgba(0,0,0,0.4)', 2, 26, 30, 4); // shadow
  P('#24150b', 0, 5, 32, 21);
  for (let y = 6; y < 22; y++) for (let x = 1; x < 31; x++) P(ramp(['#4a2c16', '#5a3820', '#6a4428', '#7a5232'], 0.5 + Math.sin((x + tx * 32) * 0.4 + y * 0.15 + hash(tx, ty, 160) * 6) * 0.25, x, y), x, y);
  P('#8a6038', 1, 6, 30, 1); P('#2e1a0c', 1, 21, 30, 2); // edge highlight and front
  P('#2e1a0c', 2, 23, 3, 6); P('#2e1a0c', 27, 23, 3, 6); // legs
  if (sheet) {
    P('#d8d4c4', 6, 8, 14, 11); P('#efece0', 6, 8, 13, 10); P('#a09a8c', 7, 9, 10, 1); P('#a09a8c', 7, 11, 11, 1);
    P('#c82828', 8, 14, 9, 3); P('#ff6a5a', 9, 14, 3, 1); // "ALTO" in red
    P('#8a847a', 14, 17, 5, 1); P('#d8d4c4', 17, 18, 3, 2); // torn corner
  } else if (hash(tx, ty, 162) > 0.4) { // only the contamination sheet desk has papers; the others may hold a mug
    P('#e8e4d8', 22, 10, 5, 5); P('#5a2a1a', 23, 11, 3, 3);
  }
}
function bookshelf(g: Target, ox: number, oy: number, tx: number, ty: number) {
  floor(g, ox, oy, tx, ty);
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('#1e1208', 1, 0, 30, 31); P('#4a2e16', 2, 0, 28, 30); P('#2a180a', 4, 2, 24, 26);
  const spines = ['#8a2424', '#24508a', '#2a7a3a', '#a88028', '#5a2a7a', '#3a3a3a', '#8a5a2a'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const by = 2 + shelf * 9;
    P('#5e3a1e', 4, by + 8, 24, 1); P('#7a5230', 4, by + 8, 24, 1);
    let x = 4;
    while (x < 27) {
      const w = 2 + Math.floor(hash(tx * 7 + x, ty * 3 + shelf, 171) * 2), h = 5 + Math.floor(hash(tx * 5 + x, ty + shelf, 172) * 3);
      if (hash(tx * 11 + x, ty * 7 + shelf, 173) > 0.12) {
        const c = spines[Math.floor(hash(tx * 13 + x, ty + shelf * 5, 174) * spines.length)];
        P(c, x, by + 8 - h, w, h); P('rgba(255,255,255,0.18)', x, by + 8 - h, 1, h); P('rgba(255,240,200,0.35)', x, by + 9 - h + 2, w, 1);
      }
      x += w;
    }
  }
}
function machine(g: Target, ox: number, oy: number, tx: number, ty: number) {
  floor(g, ox, oy, tx, ty);
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('rgba(0,0,0,0.45)', 2, 26, 30, 5);
  P('#121418', 0, 1, 32, 27);
  for (let y = 2; y < 27; y++) P(ramp(['#2a2e34', '#363b42', '#434950', '#51575f'], 0.75 - y * 0.018, ox + y, y), 1, y, 30, 1);
  P('#6a727c', 1, 2, 30, 1);
  P('#1a1d22', 4, 5, 13, 11); P('#24303a', 5, 6, 11, 9); // gauge panel
  P('#c8ccd0', 7, 7, 7, 7); P('#e8ecf0', 8, 8, 5, 5); P('#2a2e34', 10, 10, 1, 1); // dial
  for (let k = 0; k < 4; k++) P('#1a1d22', 19, 6 + k * 3, 9, 2); // vents
  for (const [x, y] of [[2, 3], [29, 3], [2, 25], [29, 25]]) P('#8a929c', x, y); // rivets
  P('#2a2e34', 4, 19, 24, 5); P('#3a3f46', 5, 20, 22, 3); // control strip
  if (hash(tx, ty, 180) > 0.5) P('#7a4a20', 26, 14, 2, 6); // rust
}
/** Machine lights blinking and the gauge needle shaking (drawn every frame). */
function machineAnim(g: Target, ox: number, oy: number, tx: number, ty: number, t: number) {
  const on = (k: number) => Math.sin(t * (2.5 + k) + tx * 1.7 + ty + k * 2) > 0;
  px(g, on(0) ? '#ff4a3a' : '#4a1410', ox + 7, oy + 21, 2, 1);
  px(g, on(1) ? '#4aff6a' : '#124a1c', ox + 12, oy + 21, 2, 1);
  px(g, on(2) ? '#ffd23a' : '#4a3c10', ox + 17, oy + 21, 2, 1);
  const a = -2.2 + Math.sin(t * 5 + tx) * 0.5, cx = ox + 10.5, cy = oy + 10.5;
  for (let r = 0; r < 3; r++) px(g, '#c02020', Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r));
}
function monitorDesk(g: Target, ox: number, oy: number, tx: number, ty: number) {
  desk(g, ox, oy, tx, ty, false);
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('#121418', 6, 0, 20, 16); P('#22262c', 7, 1, 18, 14); // monitor body
  P('#0a0c10', 8, 2, 16, 11); // screen (off; drawn on top when on)
  P('#2c3038', 10, 3, 4, 1); // reflection
  P('#22262c', 14, 15, 4, 3); P('#1a1d22', 11, 17, 10, 2); // stand
}
/** The monitor's screen: green text scrolling while it's on. */
function monitorAnim(g: Target, ox: number, oy: number, t: number, on: boolean) {
  if (!on) return;
  px(g, '#0e2a1c', ox + 8, oy + 2, 16, 11);
  for (let k = 0; k < 4; k++) {
    const w = 3 + Math.floor((Math.sin(Math.floor(t * 3) * 1.7 + k * 2.3) * 0.5 + 0.5) * 11);
    px(g, k === 3 && Math.sin(t * 6) > 0 ? '#c8ffd8' : '#5ae08a', ox + 9, oy + 3 + k * 3, w, 1);
  }
}
/** Pool of toxic sludge on the basement floor: glowing green liquid with a crusted rim. */
const isPool = (c: string) => c === 'g';
function sludgePool(g: Target, ox: number, oy: number, tx: number, ty: number) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = tx * S + x, wy = ty * S + y;
    const v = 0.45 + (noise(wx, wy, 13, 201) - 0.5) * 0.5 + (noise(wx, wy, 4, 202) - 0.5) * 0.2;
    px(g, ramp(['#0f2a0c', '#17400f', '#215a14', '#2e7418', '#3e8f20', '#58ad2c'], v, wx, wy), ox + x, oy + y);
  }
  // crusted rim where the pool meets the floor (irregular), with a wet dark line
  const sides: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  for (const [dx, dy] of sides) {
    if (isPool(neighbor(tx + dx, ty + dy))) continue;
    for (let i = 0; i < S; i++) {
      const depth = 2 + Math.floor(noise(tx * S + i * (dy ? 1 : 0), ty * S + i * (dx ? 1 : 0), 4, 203 + dx + dy * 2) * 5);
      for (let k = 0; k < depth; k++) {
        const x = dx === 0 ? i : dx < 0 ? k : S - 1 - k, y = dy === 0 ? i : dy < 0 ? k : S - 1 - k;
        px(g, k === depth - 1 ? '#0a1408' : ramp(['#2a2e1a', '#3a3e22', '#4a4e2a', '#5a5a30'], 0.6 - k * 0.1 + hash(x, y, 204) * 0.2, x, y), ox + x, oy + y);
      }
    }
  }
}
function sludgeAnim(g: Target, ox: number, oy: number, tx: number, ty: number, t: number) {
  // slow glossy highlights drifting, and bubbles swelling and popping
  for (let i = 0; i < 3; i++) {
    const x = 6 + ((t * (3 + i) + hash(tx, ty, 210 + i) * 30) % 20), y = 8 + i * 7;
    px(g, 'rgba(190,255,120,0.35)', ox + Math.round(x), oy + y, 4, 1);
  }
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.6 + hash(tx, ty, 220 + i)) % 1.3;
    if (ph > 1) continue;
    const x = 6 + Math.floor(hash(tx, ty, 225 + i) * 20), y = 8 + Math.floor(hash(tx, ty, 228 + i) * 16), r = 1 + Math.floor(ph * 3);
    if (ph > 0.9) { px(g, '#d8ff9a', ox + x - r - 1, oy + y, 1, 1); px(g, '#d8ff9a', ox + x + r + 1, oy + y, 1, 1); continue; } // pop
    px(g, '#7fd04a', ox + x - r, oy + y - r + 1, r * 2, r); px(g, '#c8ff8a', ox + x - r + 1, oy + y - r + 1, 1, 1);
  }
}

function stairs(g: Target, ox: number, oy: number) {
  const P = (c: string, x: number, y: number, w = 1, h = 1) => px(g, c, ox + x, oy + y, w, h);
  P('#0c0b0e', 0, 0, S, S);
  for (let i = 0; i < 6; i++) { // steps going down into the dark
    const y = i * 5, sh = 120 - i * 18;
    P(`rgb(${sh},${sh - 4},${sh + 8})`, 3, y, 26, 3);
    P(`rgb(${sh + 25},${sh + 20},${sh + 32})`, 3, y, 26, 1);
    P('#0a090c', 3, y + 3, 26, 2);
  }
  P('#3a3e46', 1, 0, 2, S); P('#6a727c', 1, 0, 1, S); P('#3a3e46', 29, 0, 2, S); P('#6a727c', 29, 0, 1, S); // railings
}

// ---------------------------------------------------------------- map layers and entry points
const OUTDOOR = new Set(['.', ',', '#', '~', '=', 'g', 'C', 'W', 'D', 'f', 'c', 'p', 'b', 'R']);
const INDOOR = new Set(['f', 'd', 'w', 'O', 'T', 'A', 'Y', 'c', 'm', 'p', 'X', 'V', 'S', 'D']);
export type Style = 'outdoor' | 'indoor' | 'basement';
const BASEMENT = new Set([...INDOOR, 'g']);
/** Whether this tile has a 32×32 version in this style of map. */
export const hasTile32 = (ch: string, style: Style) => (style === 'basement' ? BASEMENT : style === 'indoor' ? INDOOR : OUTDOOR).has(ch);

/** Static ground of one tile, painted into a map-sized pixel buffer at its place. */
function paintGround(p: Pix, ch: string, tx: number, ty: number, style: Style) {
  const ox = tx * S, oy = ty * S;
  damp = style === 'basement';
  if (style !== 'outdoor') {
    switch (ch) {
      case 'g': sludgePool(p, ox, oy, tx, ty); break;
      case 'f': floor(p, ox, oy, tx, ty); break;
      case 'd': damagedFloor(p, ox, oy, tx, ty); break;
      case 'w': interiorWall(p, ox, oy, tx, ty); break;
      case 'O': doorway(p, ox, oy, tx, ty); break;
      case 'T': desk(p, ox, oy, tx, ty, false); break;
      case 'A': desk(p, ox, oy, tx, ty, true); break;
      case 'Y': bookshelf(p, ox, oy, tx, ty); break;
      case 'c': floor(p, ox, oy, tx, ty); crate(p, ox, oy); break;
      case 'm': machine(p, ox, oy, tx, ty); break;
      case 'p': floor(p, ox, oy, tx, ty); pipe(p, ox, oy); break;
      case 'X': case 'V': monitorDesk(p, ox, oy, tx, ty); break;
      case 'S': stairs(p, ox, oy); break;
      case 'D': floor(p, ox, oy, tx, ty); door(p, ox, oy); break;
    }
    return;
  }
  switch (ch) {
    case '.': grassBase(p, ox, oy, tx, ty); grassDetails(p, ox, oy, tx, ty); break;
    case ',': grassBase(p, ox, oy, tx, ty, 0.32); tallGrassEdges(p, ox, oy, tx, ty); break;
    case 'C': dirt(p, ox, oy, tx, ty); car(p, ox, oy); break;
    case 'W': brickWall(p, ox, oy, tx, ty); break;
    case 'R': roof(p, ox, oy, tx, ty); break;
    case 'D': door(p, ox, oy); break;
    case 'f': concrete(p, ox, oy, tx, ty); break;
    case 'c': grassBase(p, ox, oy, tx, ty); crate(p, ox, oy); break;
    case 'p': grassBase(p, ox, oy, tx, ty, 0.1); pipe(p, ox, oy); break;
    case 'b': planks(p, ox, oy); break;
    case '#': treeGround(p, ox, oy, tx, ty); break;
    case '~': case 'g': water(p, ox, oy, tx, ty, false); break;
    case '=': dirt(p, ox, oy, tx, ty); break;
  }
}

function toCanvas(p: Pix) {
  const c = document.createElement('canvas');
  c.width = p.w;
  c.height = p.h;
  c.getContext('2d')!.putImageData(new ImageData(p.data as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), 0, 0);
  return c;
}

/**
 * The whole map pre-drawn into a few big images (drawing a handful of images per frame is much cheaper than
 * hundreds of small ones): the ground, the tree canopies (offset 8, 32 so they can overflow) and the tall grass
 * in each wind position (offset 0, 16).
 */
export interface MapLayers { ground: HTMLCanvasElement; canopy: HTMLCanvasElement | null; wind: (HTMLCanvasElement | null)[] | null }
const layers = new Map<string, MapLayers>();
/** Wind frames still to be drawn, a little at a time (see warmStep). */
let backlog: (() => void)[] = [];
export function clearTile32Cache() { layers.clear(); backlog = []; }

function windPix(grid: string[][], k: number, rows: [number, number], p: Pix) {
  for (let ty = rows[0]; ty < rows[1]; ty++) for (let tx = 0; tx < grid[ty].length; tx++) {
    if (grid[ty][tx] === ',') tallGrassBlades(p, tx * S, ty * S + 16, tx, ty, (k / WIND_FRAMES) * WIND_PERIOD);
  }
}

/**
 * Layers of a map, built when entering it (behind the fade): ground, canopies and the first wind frame now,
 * the other wind frames in the background, so entering stays quick even on slow phones.
 */
export function mapLayers(mapId: string, grid: string[][], style: Style = 'outdoor'): MapLayers {
  const ready = layers.get(mapId);
  if (ready) return ready;
  const W = grid[0].length * S, H = grid.length * S;
  const ground = new Pix(W, H);
  const canopy = new Pix(W + 16, H + 32);
  for (let ty = 0; ty < grid.length; ty++) for (let tx = 0; tx < grid[ty].length; tx++) {
    const ch = grid[ty][tx];
    if (!hasTile32(ch, style)) continue;
    paintGround(ground, ch, tx, ty, style);
    if (ch === '#') treeCanopy(canopy, tx * S + 8, ty * S + 32, tx, ty);
  }
  const hasGrass = grid.some((row) => row.includes(',')), hasTrees = grid.some((row) => row.includes('#'));
  const first = new Pix(W, H + 16);
  if (hasGrass) windPix(grid, 0, [0, grid.length], first);
  // maps without tall grass or trees get no wind/canopy layers (nothing to draw every frame)
  const L: MapLayers = {
    ground: toCanvas(ground),
    canopy: hasTrees ? toCanvas(canopy) : null,
    wind: hasGrass ? [toCanvas(first), ...Array<null>(WIND_FRAMES - 1).fill(null)] : null,
  };
  layers.set(mapId, L);
  for (let k = 1; hasGrass && k < WIND_FRAMES; k++) {
    const p = new Pix(W, H + 16);
    for (let ty = 0; ty < grid.length; ty += 2) backlog.push(() => windPix(grid, k, [ty, Math.min(grid.length, ty + 2)], p));
    backlog.push(() => { L.wind![k] = toCanvas(p); });
  }
  return L;
}

/** Does background work for up to `budgetMs` milliseconds (called once per frame by the overworld). */
export function warmStep(budgetMs = 3) {
  const end = performance.now() + budgetMs;
  while (backlog.length && performance.now() < end) backlog.shift()!();
}

/** Tall grass in the current wind position (holds still while the other positions are being prepared). */
export function windLayer(L: MapLayers, t: number) {
  if (!L.wind) return null;
  const k = Math.floor(((t % WIND_PERIOD) / WIND_PERIOD) * WIND_FRAMES);
  return L.wind[k] ?? L.wind[0]!;
}

/** Draws only the part of a big layer that is on screen (cheaper than the whole image every frame). */
export function blitLayer(g: G, img: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
  const sx = Math.max(0, -x), sy = Math.max(0, -y);
  const sw = Math.min(img.width - sx, w - Math.max(0, x)), sh = Math.min(img.height - sy, h - Math.max(0, y));
  if (sw <= 0 || sh <= 0) return;
  g.drawImage(img, sx, sy, sw, sh, Math.max(0, x), Math.max(0, y), sw, sh);
}

/**
 * Per-frame animation of a tile (water, sewage pouring, machine lights, monitor) at screen pixel (sx, sy) of the
 * 2× canvas. `now` is the tile as it is right now (it may differ from the map, e.g. a monitor that shut off).
 */
export function animTile32(g: G, ch: string, sx: number, sy: number, tx: number, ty: number, t: number, now = ch, style: Style = 'outdoor') {
  if (ch === 'g' && style === 'basement') sludgeAnim(g, sx, sy, tx, ty, t);
  else if (ch === 'm') machineAnim(g, sx, sy, tx, ty, t);
  else if (ch === 'X') monitorAnim(g, sx, sy, t, now === 'X');
  else if (ch === 'p' && ['~', 'g'].includes(neighbor(tx, ty + 1))) pipeStream(g, sx, sy, t);
  else if (ch === '~' || ch === 'g') waterAnim(g, sx, sy, tx, ty, t, ch === 'g');
}

/** The sewage spreading in the river, drawn after all the water so the soft stain can cross tile edges. */
export function drawSludge32(g: G, sx: number, sy: number, tx: number, ty: number, t: number) {
  const ox = sx, oy = sy;
  // the sewage spreading in the river: soft green stains drifting with the current (beyond the tile edges)
  const pulse = 0.5 + 0.12 * Math.sin(t * 1.5 + tx);
  for (let i = 0; i < 6; i++) {
    const cx = ox + 16 + Math.sin(t * 0.6 + i * 1.9 + tx) * 9 + i * 3;
    const cy = oy + 12 + Math.cos(t * 0.5 + i * 2.3) * 5 + i * 1.5;
    const r = 16 - i * 1.5;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, `rgba(130,215,60,${pulse - i * 0.05})`);
    gr.addColorStop(0.6, `rgba(100,190,50,${(pulse - i * 0.05) * 0.5})`);
    gr.addColorStop(1, 'rgba(90,170,40,0)');
    g.fillStyle = gr;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 4; i++) { // bubbles popping
    const ph = (t * 0.7 + hash(tx, ty, i)) % 1;
    if (ph > 0.65) continue;
    const x = 4 + Math.floor(hash(tx, ty, i + 5) * 24), y = 6 + Math.floor(hash(tx, ty, i + 9) * 18);
    const r = 1 + Math.floor(ph * 3);
    px(g, '#9ae05a', ox + x - r, oy + y, r * 2, 1); px(g, '#d8ff9a', ox + x - r + 1, oy + y - 1, Math.max(1, r * 2 - 2), 1);
  }
  if (neighbor(tx, ty - 1) === 'p') { // splash where the stream hits the water
    for (let i = 0; i < 8; i++) {
      const a = (t * 3 + i * 0.8) % 1;
      px(g, a < 0.5 ? '#d8ff9a' : '#9ae05a', ox + 10 + Math.floor(hash(tx, ty, i + 30) * 12) + Math.round(Math.sin(i * 2 + t * 4) * 2), oy + 1 + Math.floor(a * 6));
    }
  }
}
