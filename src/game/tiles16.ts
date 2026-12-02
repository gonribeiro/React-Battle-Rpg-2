// 16-bit style tiles (sample: riverbank). Texture, shading and smooth edges
// between terrains, by checking the neighboring tiles.
const T = 16;
type G = CanvasRenderingContext2D;

let neighborOf: (tx: number, ty: number) => string = () => '';
/** The overworld passes in the current map before drawing, so edges can check their neighbors. */
export function setNeighbors(fn: (tx: number, ty: number) => string) { neighborOf = fn; }
/** The tile next to (tx, ty) on the current map (used by the 32×32 tiles too). */
export const neighbor = (tx: number, ty: number) => neighborOf(tx, ty);

const r = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const GRASS_TILES = new Set(['.', ',', 'n', '#', '2', '3', 'C']);
export const isGrass = (c: string) => GRASS_TILES.has(c);

function grass(g: G, px: number, py: number, tx: number, ty: number) {
  r(g, '#3f8436', px, py, T, T);
  // two-tone dotted texture
  for (let i = 0; i < 22; i++) {
    const x = Math.floor(hash(tx, ty, i) * 16), y = Math.floor(hash(tx, ty, i + 50) * 16);
    r(g, i % 3 ? '#4a933e' : '#357229', px + x, py + y, 1, 1);
  }
  // tufts
  for (let i = 0; i < 3; i++) {
    const x = 1 + Math.floor(hash(tx, ty, i + 90) * 12), y = 3 + Math.floor(hash(tx, ty, i + 95) * 11);
    r(g, '#2c6524', px + x, py + y + 1, 3, 1);
    r(g, '#5aa548', px + x, py + y - 1, 1, 2);
    r(g, '#6db654', px + x + 1, py + y - 2, 1, 3);
    r(g, '#5aa548', px + x + 2, py + y - 1, 1, 2);
  }
  if (hash(tx, ty, 7) > 0.88) { // rare little flower
    const x = 3 + Math.floor(hash(tx, ty, 8) * 10), y = 3 + Math.floor(hash(tx, ty, 9) * 10);
    const color = ['#f6e27a', '#ffffff', '#f2a0c0'][Math.floor(hash(tx, ty, 10) * 3)];
    r(g, color, px + x, py + y, 2, 2); r(g, '#c08a20', px + x, py + y + 1, 1, 1);
  }
}

function tallGrass(g: G, px: number, py: number, tx: number, ty: number, t: number) {
  r(g, '#2f6d29', px, py, T, T);
  for (let i = 0; i < 18; i++) r(g, '#285e23', px + Math.floor(hash(tx, ty, i) * 16), py + Math.floor(hash(tx, ty, i + 30) * 16), 1, 1);
  // three layers of leaves, swaying
  const swayOffset = (k: number) => (Math.sin(t * 2.2 + tx * 0.8 + ty * 0.5 + k) > 0.45 ? 1 : 0);
  const layers: [string, string, number][] = [['#2a6125', '#3c8034', 0], ['#3e8a35', '#57a347', 5], ['#4f9a40', '#78c25c', 10]];
  for (const [base, tip, y0] of layers) {
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(hash(tx, ty + y0, i) * 15);
      const heightPx = 3 + Math.floor(hash(tx, ty, i + y0) * 5);
      const b = swayOffset(i + y0);
      r(g, base, px + x, py + y0 + 6 - heightPx + 3, 1, heightPx);
      r(g, tip, px + x + b, py + y0 + 6 - heightPx + 2, 1, 2);
    }
  }
}

function tree(g: G, px: number, py: number, tx: number, ty: number) {
  // tall tree: the trunk stays in the tile and the canopy rises into the tile above
  grass(g, px, py, tx, ty);
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.ellipse(px + 8, py + 14, 8, 2.8, 0, 0, Math.PI * 2); g.fill();
  r(g, '#3a2414', px + 6, py + 6, 5, 9); r(g, '#5e3a1e', px + 7, py + 6, 3, 9); r(g, '#7a4e28', px + 7, py + 8, 1, 4);
  r(g, '#3a2414', px + 5, py + 14, 7, 1); // roots
  const blob = (x: number, y: number, radius: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(px + x, py + y, radius, 0, Math.PI * 2); g.fill(); };
  blob(8, -1, 10, '#173f1c');
  blob(4, 2, 6, '#22562a'); blob(12, 2, 6, '#22562a'); blob(8, -4, 7, '#22562a');
  blob(5, 0, 4.5, '#2f7a34'); blob(11, 0, 4.5, '#2f7a34'); blob(8, -5, 4.5, '#2f7a34');
  blob(5, -3, 2.5, '#4c9a44'); blob(9, -7, 2, '#4c9a44'); blob(12, -2, 1.6, '#3e8a3c');
  r(g, '#7cc25e', px + 4, py - 4, 1, 1); r(g, '#7cc25e', px + 8, py - 8, 1, 1); r(g, '#7cc25e', px + 6, py - 6, 1, 1);
  for (let i = 0; i < 8; i++) r(g, '#1d4a22', px + 2 + Math.floor(hash(tx, ty, i) * 12), py - 2 + Math.floor(hash(tx, ty, i + 9) * 8), 1, 1);
}

function water(g: G, px: number, py: number, tx: number, ty: number, t: number) {
  // deeper blue at the bottom
  for (let y = 0; y < T; y += 4) r(g, ['#2a64a8', '#245b9c', '#205292', '#1c4a86'][y / 4], px, py + y, T, 4);
  // flowing waves
  for (let i = 0; i < 3; i++) {
    const y = 2 + i * 5;
    const x = Math.floor((t * (5 + i) + tx * 7 + i * 11) % 18) - 2;
    r(g, '#4c86c8', px + x, py + y, 4, 1);
    r(g, '#6aa2de', px + x + 1, py + y, 2, 1);
  }
  if (Math.sin(t * 3 + tx * 1.7 + ty * 2.3) > 0.9) r(g, '#d8ecff', px + 7, py + 8, 2, 1); // sparkle
  // banks: dirt and foam on the sides touching ground
  const above = neighborOf(tx, ty - 1), below = neighborOf(tx, ty + 1), left = neighborOf(tx - 1, ty), right = neighborOf(tx + 1, ty);
  const dirt = (c: string) => c !== '~' && c !== 'g' && c !== '' && c !== 'x';
  const foam = Math.sin(t * 2 + tx) > 0 ? '#e6f2ff' : '#b8d6f2';
  if (dirt(above)) { r(g, '#6e5530', px, py, T, 2); r(g, '#4a3820', px, py + 2, T, 1); r(g, foam, px + (tx % 3), py + 3, 12, 1); }
  if (dirt(below)) { r(g, foam, px + 2, py + 12, 11, 1); r(g, '#4a3820', px, py + 13, T, 1); r(g, '#6e5530', px, py + 14, T, 2); }
  if (dirt(left)) { r(g, '#6e5530', px, py, 2, T); r(g, foam, px + 2, py + 3, 1, 9); }
  if (dirt(right)) { r(g, '#6e5530', px + 14, py, 2, T); r(g, foam, px + 13, py + 4, 1, 8); }
}

function dirt(g: G, px: number, py: number, tx: number, ty: number) {
  r(g, '#8f6f45', px, py, T, T);
  for (let i = 0; i < 16; i++) r(g, i % 2 ? '#7e603a' : '#a07e50', px + Math.floor(hash(tx, ty, i) * 16), py + Math.floor(hash(tx, ty, i + 40) * 16), 1, 1);
  for (let i = 0; i < 3; i++) { // pebbles
    const x = Math.floor(hash(tx, ty, i + 70) * 13), y = Math.floor(hash(tx, ty, i + 75) * 13);
    r(g, '#b9a07a', px + x, py + y, 2, 1); r(g, '#6a5032', px + x, py + y + 1, 2, 1);
  }
  // grass creeps over the dirt at the edges, irregularly
  const sides: [number, number, (i: number, a: number) => [number, number, number, number]][] = [
    [0, -1, (i, a) => [i, 0, 1, a]], [0, 1, (i, a) => [i, 16 - a, 1, a]],
    [-1, 0, (i, a) => [0, i, a, 1]], [1, 0, (i, a) => [16 - a, i, a, 1]],
  ];
  for (const [dx, dy, ret] of sides) {
    if (!isGrass(neighborOf(tx + dx, ty + dy))) continue;
    for (let i = 0; i < T; i++) {
      const a = 1 + Math.floor(hash(tx * 3 + dx, ty * 3 + dy, i) * 3);
      const [x, y, w, h] = ret(i, a);
      r(g, '#3f8436', px + x, py + y, w, h);
    }
  }
}

function brickWall(g: G, px: number, py: number, tx: number, ty: number) {
  r(g, '#3e302a', px, py, T, T);
  for (let course = 0; course < 4; course++) {
    const offset = (course + ty) % 2 ? 4 : -4;
    for (let k = -1; k < 3; k++) {
      const x = k * 8 + offset, y = course * 4;
      const shade = ['#6a4a3c', '#5e4234', '#74523f'][Math.floor(hash(tx * 7 + k, ty * 5 + course) * 3)];
      r(g, shade, px + Math.max(0, x + 1), py + y + 1, Math.min(7, T - Math.max(0, x + 1)), 2);
      r(g, '#86624c', px + Math.max(0, x + 1), py + y + 1, Math.min(7, T - Math.max(0, x + 1)), 1);
    }
  }
  if (hash(tx, ty, 3) > 0.7) { r(g, 'rgba(40,70,30,0.7)', px + 2, py + 11, 5, 3); r(g, '#4a7a34', px + 3, py + 12, 2, 1); } // moss
  if (hash(tx, ty, 4) > 0.75) r(g, 'rgba(0,0,0,0.25)', px + 9, py, 3, 16); // drip stains
  if (!['W', 'D'].includes(neighborOf(tx, ty + 1))) r(g, 'rgba(0,0,0,0.35)', px, py + 14, T, 2); // baseboard
}

// ---------------------------------------------------------------- interior (factory and basement)
const WALLS = new Set(['w', 'x']);
function wallShadow(g: G, px: number, py: number, tx: number, ty: number) {
  if (WALLS.has(neighborOf(tx, ty - 1))) { r(g, 'rgba(0,0,0,0.35)', px, py, T, 2); r(g, 'rgba(0,0,0,0.18)', px, py + 2, T, 2); }
  if (WALLS.has(neighborOf(tx - 1, ty))) r(g, 'rgba(0,0,0,0.2)', px, py, 2, T);
}

function floor(g: G, px: number, py: number, tx: number, ty: number) {
  r(g, '#6c6a70', px, py, T, T);
  for (let i = 0; i < 18; i++) r(g, i % 2 ? '#646268' : '#75737a', px + Math.floor(hash(tx, ty, i) * 16), py + Math.floor(hash(tx, ty, i + 40) * 16), 1, 1);
  // 2×2-tile concrete slabs: seams only on some edges
  if (tx % 2 === 0) r(g, '#58565c', px, py, 1, T);
  if (ty % 2 === 0) r(g, '#58565c', px, py, T, 1);
  if (tx % 2 === 0) r(g, '#7e7c84', px + 1, py, 1, T);
  if (hash(tx, ty, 3) > 0.8) { // oil stain
    g.fillStyle = 'rgba(30,26,34,0.35)'; g.beginPath();
    g.ellipse(px + 4 + hash(tx, ty, 4) * 8, py + 4 + hash(tx, ty, 5) * 8, 3 + hash(tx, ty, 6) * 3, 2, 0, 0, Math.PI * 2); g.fill();
  }
  if (hash(tx, ty, 7) > 0.85) { const x = 3 + Math.floor(hash(tx, ty, 8) * 9); r(g, '#504e54', px + x, py + 6, 1, 3); r(g, '#504e54', px + x + 1, py + 9, 2, 1); } // crack
  wallShadow(g, px, py, tx, ty);
}

function damagedFloor(g: G, px: number, py: number, tx: number, ty: number) {
  r(g, '#3d3b42', px, py, T, T);
  for (let i = 0; i < 20; i++) r(g, i % 3 ? '#35333a' : '#46444c', px + Math.floor(hash(tx, ty, i) * 16), py + Math.floor(hash(tx, ty, i + 40) * 16), 1, 1);
  // branching crack
  let x = Math.floor(hash(tx, ty, 1) * 12) + 2, y = 0;
  for (let k = 0; k < 9; k++) {
    r(g, '#25232a', px + x, py + y, 1, 2);
    y += 2; x += hash(tx, ty, k + 11) > 0.5 ? 1 : -1;
    if (k === 4) r(g, '#25232a', px + x + 1, py + y, 3, 1);
  }
  for (let i = 0; i < 3; i++) { const cx = Math.floor(hash(tx, ty, i + 60) * 14), cy = Math.floor(hash(tx, ty, i + 64) * 14); r(g, '#5a5862', px + cx, py + cy, 2, 1); r(g, '#2a282e', px + cx, py + cy + 1, 2, 1); } // gravel
  if (hash(tx, ty, 9) > 0.86) { g.fillStyle = 'rgba(70,110,140,0.35)'; g.beginPath(); g.ellipse(px + 8, py + 10, 5, 2, 0, 0, Math.PI * 2); g.fill(); } // puddle
  wallShadow(g, px, py, tx, ty);
}

function interiorWall(g: G, px: number, py: number, tx: number, ty: number) {
  const face = !WALLS.has(neighborOf(tx, ty + 1)); // floor below: this is the visible face of the wall
  if (!face) {
    // top of the wall (seen from above): concrete slab with trimmed edges
    r(g, '#3d3850', px, py, T, T);
    for (let i = 0; i < 10; i++) r(g, i % 2 ? '#443f58' : '#37324a', px + Math.floor(hash(tx, ty, i) * 15), py + Math.floor(hash(tx, ty, i + 9) * 16), 2, 1);
    if (!WALLS.has(neighborOf(tx, ty - 1))) { r(g, '#6a6488', px, py, T, 1); r(g, '#504a68', px, py + 1, T, 1); }
    if (!WALLS.has(neighborOf(tx - 1, ty))) { r(g, '#5a5478', px, py, 1, T); }
    if (!WALLS.has(neighborOf(tx + 1, ty))) { r(g, '#26222f', px + 15, py, 1, T); }
    return;
  }
  r(g, '#4b4660', px, py, T, T);
  for (let course = 0; course < 3; course++) { // concrete blocks
    const y = course * 5, offset = (course + tx) % 2 ? 0 : 6;
    r(g, '#3e3a50', px, py + y + 4, T, 1);
    r(g, '#5a5472', px, py + y, T, 1);
    r(g, '#3e3a50', px + ((offset + 8) % 16), py + y, 1, 4);
  }
  r(g, '#2c2838', px, py + 13, T, 3); // baseboard
  r(g, '#38344a', px, py + 13, T, 1);
  if (hash(tx, ty, 5) > 0.6) r(g, 'rgba(20,18,26,0.35)', px + 3 + Math.floor(hash(tx, ty, 6) * 9), py + 2, 2, 11); // drip stains
  if (hash(tx, ty, 7) > 0.85) r(g, 'rgba(90,130,60,0.45)', px + 1, py + 10, 4, 3); // damp
}

function sludge(g: G, px: number, py: number, tx: number, ty: number, t: number) {
  // inside the river: contaminated water (water + translucent green stain), not a block
  const waterSides = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => neighborOf(tx + dx, ty + dy) === '~').length;
  if (waterSides > 0) {
    water(g, px, py, tx, ty, t);
    const pulse = 0.45 + 0.12 * Math.sin(t * 1.5 + tx);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `rgba(120,210,60,${pulse - i * 0.03})`;
      g.beginPath();
      g.ellipse(px + 8 + Math.sin(t * 0.7 + i * 1.9 + tx) * 4, py + 8 + Math.cos(t * 0.6 + i * 2.3) * 3, 6 - i * 0.4, 3.5, 0, 0, Math.PI * 2);
      g.fill();
    }
    const phase = (t * 0.9 + tx) % 1.4;
    if (phase < 1) { const bx = px + 4 + Math.floor(hash(tx, ty, 3) * 8), by = py + 5 + Math.floor(hash(tx, ty, 4) * 6); r(g, '#c8f080', bx, by, phase < 0.6 ? 1 : 2, phase < 0.6 ? 1 : 2); }
    return;
  }
  r(g, '#3e6a22', px, py, T, T);
  for (let i = 0; i < 10; i++) r(g, i % 2 ? '#4e8226' : '#355e1c', px + 1 + Math.floor(hash(tx, ty, i) * 14), py + 1 + Math.floor(hash(tx, ty, i + 20) * 14), 2, 1);
  const glow = 0.25 + 0.2 * Math.sin(t * 1.6 + tx + ty);
  g.fillStyle = `rgba(150,240,70,${glow})`; g.fillRect(px + 2, py + 2, 12, 12);
  for (let i = 0; i < 2; i++) { // bubbles
    const phase = (t * 0.8 + hash(tx, ty, i + 30) * 3) % 1.6;
    if (phase < 1) {
      const bx = px + 3 + Math.floor(hash(tx, ty, i + 31) * 9), by = py + 3 + Math.floor(hash(tx, ty, i + 32) * 9), rr = phase < 0.7 ? 1 : 2;
      r(g, '#a8ec5a', bx, by, rr, rr); r(g, '#e4ffb0', bx, by, 1, 1);
    }
  }
  // crust edge where it touches ground
  // crust only where it touches ground (not water or other sludge)
  const crust = '#5a5a3a';
  const isGround = (c: string) => c !== 'g' && c !== '~' && c !== '';
  if (isGround(neighborOf(tx, ty - 1))) r(g, crust, px, py, T, 2);
  if (isGround(neighborOf(tx, ty + 1))) r(g, crust, px, py + 14, T, 2);
  if (isGround(neighborOf(tx - 1, ty))) r(g, crust, px, py, 2, T);
  if (isGround(neighborOf(tx + 1, ty))) r(g, crust, px + 14, py, 2, T);
}

/** Ground under objects: grass outdoors, concrete indoors. */
function ground(g: G, base: string, px: number, py: number, tx: number, ty: number) {
  if (base === '.') grass(g, px, py, tx, ty); else floor(g, px, py, tx, ty);
}

function pipe(g: G, px: number, py: number, tx: number, ty: number, base: string) {
  ground(g, base, px, py, tx, ty);
  r(g, 'rgba(0,0,0,0.3)', px + 4, py + 14, 10, 2);
  r(g, '#2e3238', px + 4, py, 9, T);
  r(g, '#555c66', px + 5, py, 7, T);
  r(g, '#7c858f', px + 6, py, 2, T);
  r(g, '#a9b2bb', px + 6, py, 1, T);
  r(g, '#3a3f46', px + 11, py, 1, T);
  r(g, '#2e3238', px + 3, py + 5, 11, 3); // clamp
  r(g, '#6a727c', px + 4, py + 5, 9, 1);
  r(g, '#c0c8cf', px + 4, py + 6, 1, 1); r(g, '#c0c8cf', px + 12, py + 6, 1, 1); // bolts
  if (hash(tx, ty, 2) > 0.4) { r(g, '#8a4a22', px + 9, py + 10, 2, 3); r(g, '#a8602e', px + 9, py + 10, 1, 1); } // rust
}

function crate(g: G, px: number, py: number, tx: number, ty: number, base: string) {
  ground(g, base, px, py, tx, ty);
  r(g, 'rgba(0,0,0,0.35)', px + 2, py + 13, 14, 3);
  r(g, '#3a2410', px + 1, py + 1, 14, 13);
  r(g, '#8a5a2c', px + 2, py + 2, 12, 11);
  for (let i = 0; i < 3; i++) { r(g, '#9c6a36', px + 2, py + 2 + i * 4, 12, 1); r(g, '#6a4420', px + 2, py + 5 + i * 4, 12, 1); } // planks
  r(g, '#5a3a1a', px + 2, py + 2, 2, 11); r(g, '#5a3a1a', px + 12, py + 2, 2, 11); // braces
  g.strokeStyle = '#5a3a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(px + 4, py + 12); g.lineTo(px + 12, py + 3); g.stroke();
  for (const [x, y] of [[2, 2], [13, 2], [2, 12], [13, 12]]) r(g, '#c8b080', px + x, py + y, 1, 1); // nails
  if (hash(tx, ty, 4) > 0.75) r(g, '#2a1a0a', px + 9, py + 6, 3, 2); // broken plank
}

function machine(g: G, px: number, py: number, tx: number, ty: number, t: number, base: string) {
  ground(g, base, px, py, tx, ty);
  r(g, 'rgba(0,0,0,0.35)', px + 1, py + 13, 15, 3);
  r(g, '#16181e', px + 1, py + 1, 14, 14);
  r(g, '#3a404c', px + 2, py + 2, 12, 12);
  r(g, '#525a68', px + 2, py + 2, 12, 1);
  r(g, '#0c1a14', px + 3, py + 3, 10, 5); // screen
  const rowIdx = Math.floor(t * 3 + tx) % 4;
  r(g, '#3adf8a', px + 4, py + 4 + rowIdx, 6 - rowIdx, 1);
  r(g, '#1d6a44', px + 4, py + 4 + ((rowIdx + 2) % 4), 4, 1);
  const blinkOn = (k: number) => Math.sin(t * 4 + tx * 2 + ty + k) > 0;
  r(g, blinkOn(0) ? '#ff4040' : '#5a1818', px + 4, py + 9, 2, 2);
  r(g, blinkOn(2) ? '#40ff60' : '#185a28', px + 7, py + 9, 2, 2);
  r(g, blinkOn(4) ? '#ffd040' : '#5a4a18', px + 10, py + 9, 2, 2);
  for (let i = 0; i < 3; i++) r(g, '#262a32', px + 4, py + 12 + (i % 2), 8, 1); // vent
}

/** Draws the tile in 16-bit style. Returns false if the tile has no new version yet. */
export function drawTile16(g: G, ch: string, px: number, py: number, tx: number, ty: number, t: number, base = 'f'): boolean {
  switch (ch) {
    case '.': grass(g, px, py, tx, ty); return true;
    case ',': tallGrass(g, px, py, tx, ty, t); return true;
    case '#': tree(g, px, py, tx, ty); return true;
    case '~': water(g, px, py, tx, ty, t); return true;
    case '=': dirt(g, px, py, tx, ty); return true;
    case 'W': brickWall(g, px, py, tx, ty); return true;
    case 'f': floor(g, px, py, tx, ty); return true;
    case 'd': damagedFloor(g, px, py, tx, ty); return true;
    case 'w': interiorWall(g, px, py, tx, ty); return true;
    case 'g': sludge(g, px, py, tx, ty, t); return true;
    case 'p': pipe(g, px, py, tx, ty, base); return true;
    case 'c': crate(g, px, py, tx, ty, base); return true;
    case 'm': machine(g, px, py, tx, ty, t, base); return true;
    default: return false;
  }
}

/** Fireflies above the darkness (night at the riverbank). */
/** Position (world pixels) and glow (0–1, or below 0.1 when off) of firefly `i`; also used to light them up. */
export function fireflyAt(i: number, widthPx: number, heightPx: number, t: number) {
  const bx = hash(i, 1) * widthPx, by = hash(i, 2) * heightPx;
  return { x: bx + Math.sin(t * 0.6 + i) * 12, y: by + Math.cos(t * 0.5 + i * 1.3) * 8, glow: Math.sin(t * 2 + i * 2.1) };
}

export function drawFireflies(g: G, n: number, cx: number, cy: number, widthPx: number, heightPx: number, t: number) {
  for (let i = 0; i < n; i++) {
    const f = fireflyAt(i, widthPx, heightPx, t);
    const x = Math.round(f.x - cx), y = Math.round(f.y - cy);
    const glow = f.glow;
    if (glow < 0.1) continue;
    g.fillStyle = `rgba(210,255,120,${0.25 * glow})`;
    g.fillRect(x - 2, y - 2, 5, 5);
    g.fillStyle = `rgba(240,255,170,${glow})`;
    g.fillRect(x, y, 1, 1);
  }
}

/** Dust in the air (interiors): light particles drifting slowly. Drawn below the darkness,
 *  so it only shows where there's light (flashlight beam, lamps on). */
export function drawDust(g: G, n: number, cx: number, cy: number, widthPx: number, heightPx: number, t: number, viewW = Infinity, viewH = Infinity) {
  for (let i = 0; i < n; i++) {
    const drift = 3 + hash(i, 5) * 5;
    const x = Math.round(((hash(i, 1) * widthPx + t * drift + Math.sin(t * 0.4 + i) * 10) % widthPx) - cx);
    const y = Math.round(((hash(i, 2) * heightPx + t * drift * 0.35 + Math.cos(t * 0.3 + i * 1.7) * 6) % heightPx) - cy);
    if (x < -2 || y < -2 || x > viewW + 2 || y > viewH + 2) continue; // off screen
    const shimmer = 0.5 + 0.5 * Math.sin(t * 0.9 + i * 2.3);
    const a = 0.35 + 0.45 * shimmer;
    if (hash(i, 3) > 0.7) { // cross-shaped sparkle (not square)
      g.fillStyle = `rgba(235,230,210,${(a * 0.3).toFixed(2)})`;
      g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1);
      g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1);
    }
    g.fillStyle = shimmer > 0.93 ? 'rgba(255,252,235,0.95)' : `rgba(230,225,210,${a.toFixed(2)})`; // twinkles every now and then
    g.fillRect(x, y, 1, 1);
  }
}
