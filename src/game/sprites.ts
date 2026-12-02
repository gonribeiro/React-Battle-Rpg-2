// Pixel art drawn in code: characters, tiles and map objects.
import type { Dir } from './state';
import { drawTile16 } from './tiles16';

export const T = 16; // tile size

// ---------- Characters ----------
// k outline, h hair, s skin, e eye, w shirt, j jacket, p pants, b shoe
const DOWN = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...khsesseshk...',
  '....kssssssk....',
  '.....kksskk.....',
  '....kjjjjjjk....',
  '...kjjjwwjjjk...',
  '...ksjjwwjjsk...',
  '....kjjjjjjk....',
  '....kppkkppk....',
  '....kppk.kppk...',
  '....kbbk.kbbk...',
];
const DOWN_W = [...DOWN.slice(0, 13), '....kppkkppk....', '....kppk.kbbk...', '....kbbk........'];
const UP = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '....khhhhhhk....',
  '.....kksskk.....',
  '....kjjjjjjk....',
  '...kjjjjjjjjk...',
  '...ksjjjjjjsk...',
  '....kjjjjjjk....',
  '....kppkkppk....',
  '....kppk.kppk...',
  '....kbbk.kbbk...',
];
const UP_W = [...UP.slice(0, 13), '....kppkkppk....', '....kppk.kbbk...', '....kbbk........'];
const SIDE = [
  '................',
  '.....kkkkk......',
  '....khhhhhk.....',
  '...khhhhhhhk....',
  '...khhhhhhhk....',
  '...khhhsssssk...',
  '...khhhsssesk...',
  '....khhssssk....',
  '.....kksskk.....',
  '....kjjjjjk.....',
  '....kjjjjjk.....',
  '....kjjsjjk.....',
  '....kjjjjjk.....',
  '.....kppk.......',
  '.....kppk.......',
  '.....kbbbk......',
];
const SIDE_W = [...SIDE.slice(0, 13), '....kpkkpk......', '...kpk..kpk.....', '...kbk...kbk....'];

export interface Look { h: string; s: string; j: string; p: string; b: string; w: string }

export const LOOKS: Record<string, Look> = {
  adriana: { h: '#5a2e1a', s: '#f0c08a', j: '#c8323a', p: '#2b3550', b: '#1a1a1a', w: '#f4f4f4' },
  ze: { h: '#d8d8d8', s: '#b97c50', j: '#3d6e3a', p: '#5a4a3a', b: '#3a2a1a', w: '#e8e0c0' },
};

const cache = new Map<string, HTMLCanvasElement>();

function sprite(look: string, rows: string[], flip: boolean): HTMLCanvasElement {
  const key = `${look}|${rows === DOWN ? 'd' : rows === DOWN_W ? 'dw' : rows === UP ? 'u' : rows === UP_W ? 'uw' : rows === SIDE ? 's' : 'sw'}|${flip}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const L = LOOKS[look] ?? LOOKS.ze;
  const pal: Record<string, string> = { k: '#16121c', e: '#16121c', ...L };
  const c = document.createElement('canvas');
  c.width = T;
  c.height = T;
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      if (!ch || ch === '.') continue;
      g.fillStyle = pal[ch] ?? '#ff00ff';
      g.fillRect(flip ? 15 - x : x, y, 1, 1);
    }
  });
  cache.set(key, c);
  return c;
}

/** frame: 0 standing, 1 step A, 2 step B (mirrored) */
/** `bob` lifts the body (not the shadow) a pixel, for the idle breathing. */
export function drawChar(g: CanvasRenderingContext2D, look: string, dir: Dir, frame: number, x: number, y: number, bob = 0) {
  let rows: string[];
  let flip = false;
  if (dir === 'down') { rows = frame ? DOWN_W : DOWN; flip = frame === 2; }
  else if (dir === 'up') { rows = frame ? UP_W : UP; flip = frame === 2; }
  else { rows = frame ? SIDE_W : SIDE; flip = dir === 'left'; }
  // shadow
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.beginPath();
  g.ellipse(x + 8, y + 15, 5, 2, 0, 0, Math.PI * 2);
  g.fill();
  g.drawImage(sprite(look, rows, flip), Math.round(x), Math.round(y - 2 - bob));
}

// ---------- Tiles ----------
const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function speckle(g: CanvasRenderingContext2D, px: number, py: number, tx: number, ty: number, color: string, n: number) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = hash(tx, ty, i * 3 + 1);
    const b = hash(tx, ty, i * 3 + 2);
    g.fillRect(px + Math.floor(a * 15), py + Math.floor(b * 15), 1, 1);
  }
}

function rect(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = c;
  g.fillRect(x, y, w, h);
}

export const BLOCK = new Set('#~WHRpcmTkBFxwCPYvKXjQgVA'.split('')); // g = toxic sludge (not walkable)

/** Draws tile `ch` at (px,py). `base` is the floor drawn under objects. */
export function drawTile(g: CanvasRenderingContext2D, ch: string, px: number, py: number, tx: number, ty: number, t: number, base: string) {
  if (drawTile16(g, ch, px, py, tx, ty, t, base)) return; // 16-bit version, when there is one
  switch (ch) {
    case '.': {
      rect(g, '#3f8f3a', px, py, T, T);
      speckle(g, px, py, tx, ty, '#357a31', 6);
      speckle(g, px, py, tx, ty + 99, '#4fa846', 3);
      break;
    }
    case 'n': {
      drawTile(g, '.', px, py, tx, ty, t, base);
      const cols = ['#ff6b8a', '#ffd84a', '#ffffff', '#b98aff'];
      for (let i = 0; i < 3; i++) {
        const fx = px + 2 + Math.floor(hash(tx, ty, i + 40) * 11);
        const fy = py + 2 + Math.floor(hash(tx, ty, i + 50) * 11);
        rect(g, cols[Math.floor(hash(tx, ty, i + 60) * 4)], fx, fy, 2, 2);
        rect(g, '#2a6a26', fx, fy + 2, 1, 2);
      }
      break;
    }
    case ',': {
      rect(g, '#2f7a2e', px, py, T, T);
      const sway = Math.sin(t * 2 + tx * 0.7 + ty * 0.3) > 0.6 ? 1 : 0;
      g.fillStyle = '#4fae45';
      for (let i = 0; i < 4; i++) {
        const bx = px + 1 + (i % 2) * 8 + (ty % 2) * 3;
        const by = py + 2 + Math.floor(i / 2) * 7;
        g.fillRect(bx + sway, by, 1, 4);
        g.fillRect(bx + 2 + sway, by - 1, 1, 5);
        g.fillRect(bx + 4 + sway, by + 1, 1, 3);
      }
      g.fillStyle = '#1f5a1f';
      g.fillRect(px, py + 14, T, 2);
      break;
    }
    case '#': {
      drawTile(g, '.', px, py, tx, ty, t, base);
      rect(g, '#5a3a20', px + 6, py + 10, 4, 6);
      g.fillStyle = '#1f5f26';
      g.beginPath();
      g.arc(px + 8, py + 7, 7.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d7a33';
      g.beginPath();
      g.arc(px + 6, py + 5, 4, 0, Math.PI * 2);
      g.fill();
      speckle(g, px, py - 2, tx, ty + 7, '#3f9a44', 4);
      break;
    }
    case '~': {
      rect(g, '#22579c', px, py, T, T);
      g.fillStyle = '#3a78c0';
      const o = Math.floor((t * 6 + tx * 3) % 16);
      g.fillRect(px + ((o + 2) % 14), py + 4, 3, 1);
      g.fillRect(px + ((o + 9) % 13), py + 11, 4, 1);
      g.fillStyle = '#6aa6e8';
      if (Math.sin(t * 3 + tx + ty * 2) > 0.85) g.fillRect(px + 7, py + 7, 2, 1);
      break;
    }
    case 'g': {
      rect(g, '#41551e', px, py, T, T);
      rect(g, '#5e7a22', px + 2, py + 2, 12, 12);
      g.fillStyle = '#9adf3a';
      const ph = (t * 1.5 + hash(tx, ty) * 6) % 3;
      if (ph < 1.4) {
        const r = 1 + ph;
        g.beginPath();
        g.arc(px + 4 + hash(tx, ty, 3) * 8, py + 4 + hash(tx, ty, 4) * 8, r, 0, Math.PI * 2);
        g.fill();
      }
      speckle(g, px, py, tx, ty, '#7cb02a', 4);
      break;
    }
    case '=': {
      rect(g, '#9b7b4f', px, py, T, T);
      speckle(g, px, py, tx, ty, '#86683f', 7);
      speckle(g, px, py, tx, ty + 3, '#b0915f', 3);
      break;
    }
    case 'r': {
      rect(g, '#46464e', px, py, T, T);
      speckle(g, px, py, tx, ty, '#52525a', 5);
      break;
    }
    case 's': {
      rect(g, '#b8b0a0', px, py, T, T);
      rect(g, '#a49c8c', px, py + 15, T, 1);
      rect(g, '#a49c8c', px + 15, py, 1, T);
      break;
    }
    case 'W': {
      rect(g, '#5d4b40', px, py, T, T);
      g.fillStyle = '#4a3a31';
      for (let r = 0; r < 4; r++) {
        g.fillRect(px, py + r * 4 + 3, T, 1);
        g.fillRect(px + ((r % 2) * 6 + 3), py + r * 4, 1, 3);
        g.fillRect(px + ((r % 2) * 6 + 11), py + r * 4, 1, 3);
      }
      if (hash(tx, ty) > 0.85) rect(g, '#2f5a2a', px + 3, py + 9, 3, 2);
      break;
    }
    case 'H': {
      rect(g, '#e8dcc0', px, py, T, T);
      rect(g, '#cfc2a4', px, py + 14, T, 2);
      if ((tx + ty) % 2 === 0) {
        rect(g, '#5a7ab0', px + 4, py + 3, 8, 7);
        rect(g, '#8ab0e0', px + 5, py + 4, 3, 2);
        rect(g, '#8a7a5a', px + 3, py + 10, 10, 1);
      }
      break;
    }
    case 'R': {
      rect(g, '#a83a32', px, py, T, T);
      g.fillStyle = '#8a2e28';
      for (let r = 0; r < 4; r++) g.fillRect(px, py + r * 4 + 3, T, 1);
      g.fillStyle = '#c4544a';
      g.fillRect(px + (ty % 2) * 4, py, 2, 1);
      break;
    }
    case 'f': {
      rect(g, '#6c6a6e', px, py, T, T);
      speckle(g, px, py, tx, ty, '#5e5c60', 6);
      rect(g, '#625f64', px, py, T, 1);
      break;
    }
    case 'd': {
      rect(g, '#3b3940', px, py, T, T);
      speckle(g, px, py, tx, ty, '#2c2a30', 7);
      if (hash(tx, ty, 9) > 0.7) { rect(g, '#262429', px + 3, py + 8, 6, 1); rect(g, '#262429', px + 8, py + 9, 1, 3); }
      break;
    }
    case 'q': {
      rect(g, '#9a6a3e', px, py, T, T);
      g.fillStyle = '#80552f';
      g.fillRect(px, py + 3, T, 1);
      g.fillRect(px, py + 7, T, 1);
      g.fillRect(px, py + 11, T, 1);
      g.fillRect(px, py + 15, T, 1);
      g.fillRect(px + ((ty * 5) % 16), py, 1, 3);
      break;
    }
    case 'z': {
      rect(g, '#e4ecef', px, py, T, T);
      rect(g, '#c8d4d8', px, py + 7, T, 1);
      rect(g, '#c8d4d8', px + 7, py, 1, T);
      break;
    }
    case 'u': {
      rect(g, '#9a2f3a', px, py, T, T);
      rect(g, '#c0a040', px + 1, py + 1, 14, 1);
      rect(g, '#c0a040', px + 1, py + 14, 14, 1);
      break;
    }
    case 'l': {
      rect(g, '#8693a0', px, py, T, T);
      rect(g, '#74808c', px, py + 15, T, 1);
      rect(g, '#74808c', px + 15, py, 1, T);
      rect(g, '#9aa6b2', px, py, T, 1);
      break;
    }
    case 'L': {
      rect(g, '#4d5862', px, py, T, T);
      rect(g, '#414b54', px, py + 15, T, 1);
      rect(g, '#414b54', px + 15, py, 1, T);
      if (hash(tx, ty) > 0.6) {
        g.fillStyle = `rgba(120,220,90,${0.25 + 0.1 * Math.sin(t * 2 + tx)})`;
        g.fillRect(px + 3, py + 5, 8, 4);
      }
      break;
    }
    case 'O': drawTile(g, base, px, py, tx, ty, t, base); rect(g, 'rgba(0,0,0,0.25)', px, py, T, 3); break;
    case 'D': {
      drawTile(g, base === 'f' || base === 'd' ? 'f' : base, px, py, tx, ty, t, base);
      rect(g, '#3a2414', px + 1, py, 14, 16);
      rect(g, '#6a4424', px + 2, py + 1, 12, 15);
      rect(g, '#7c522c', px + 3, py + 2, 4, 13);
      rect(g, '#7c522c', px + 9, py + 2, 4, 13);
      rect(g, '#e0c040', px + 11, py + 8, 2, 2);
      break;
    }
    case 'S': {
      rect(g, '#2a2830', px, py, T, T);
      for (let i = 0; i < 4; i++) {
        const sh = 150 - i * 25; // steps get darker as they go down
        rect(g, `rgb(${sh},${sh - 4},${sh + 10})`, px + 1, py + i * 4, 14, 3);
        rect(g, '#1a1820', px + 1, py + i * 4 + 3, 14, 1);
      }
      rect(g, '#5a5866', px, py, 1, T);
      rect(g, '#5a5866', px + 15, py, 1, T);
      // arrow showing the way through
      const b = Math.sin(t * 4) > 0 ? 1 : 0;
      g.fillStyle = '#e8c860';
      g.beginPath();
      g.moveTo(px + 5, py + 6 + b); g.lineTo(px + 11, py + 6 + b); g.lineTo(px + 8, py + 10 + b);
      g.fill();
      break;
    }
    case 'b': {
      rect(g, '#7a5530', px, py, T, T);
      g.fillStyle = '#5c3e22';
      for (let i = 0; i < 4; i++) g.fillRect(px + i * 4 + 3, py, 1, T);
      break;
    }
    case 'w': {
      rect(g, '#3d384a', px, py, T, T);
      rect(g, '#4b4560', px, py, T, 5);
      rect(g, '#2c2836', px, py + 13, T, 3);
      break;
    }
    case 'x': rect(g, '#060509', px, py, T, T); break;
    case 'p': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#4a5058', px + 3, py, 10, T);
      rect(g, '#6a737c', px + 4, py, 3, T);
      rect(g, '#353a40', px + 11, py, 2, T);
      rect(g, '#2c3036', px + 2, py + 6, 12, 2);
      if (hash(tx, ty) > 0.5) rect(g, '#8a5a2a', px + 8, py + 10, 2, 2);
      break;
    }
    case 'c': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#6a4422', px + 1, py + 2, 14, 13);
      rect(g, '#8c5e30', px + 2, py + 3, 12, 11);
      g.strokeStyle = '#6a4422';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(px + 2.5, py + 3.5); g.lineTo(px + 13.5, py + 13.5);
      g.moveTo(px + 13.5, py + 3.5); g.lineTo(px + 2.5, py + 13.5);
      g.stroke();
      break;
    }
    case 'm': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#2a2e36', px + 1, py + 1, 14, 15);
      rect(g, '#3c424c', px + 2, py + 2, 12, 6);
      rect(g, '#20242a', px + 3, py + 10, 10, 1);
      rect(g, '#20242a', px + 3, py + 12, 10, 1);
      const on = Math.sin(t * 4 + tx * 2 + ty) > 0;
      rect(g, on ? '#ff4040' : '#601818', px + 4, py + 4, 2, 2);
      rect(g, on ? '#40ff60' : '#186028', px + 9, py + 4, 2, 2);
      break;
    }
    case 'K': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#3a5a5a', px + 1, py + 1, 14, 15);
      rect(g, '#5a8a8a', px + 2, py + 1, 3, 15);
      const lvl = 6 + Math.sin(t + tx) * 1.5;
      rect(g, '#6acf3a', px + 5, py + lvl, 8, 15 - lvl);
      rect(g, '#9aef5a', px + 5, py + lvl, 8, 1);
      break;
    }
    case 'T': // table
    case 'A': { // table with a sheet (can be examined)
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#5a3a1e', px, py + 3, T, 10);
      rect(g, '#8a5a30', px, py + 3, T, 7);
      rect(g, '#3a2410', px + 1, py + 13, 2, 3);
      rect(g, '#3a2410', px + 13, py + 13, 2, 3);
      if (ch === 'A') {
        rect(g, '#f0f0e0', px + 3, py + 4, 6, 5);
        rect(g, '#9a9488', px + 4, py + 5, 4, 1);
        rect(g, '#c03030', px + 4, py + 7, 3, 1); // "ALTO" in red
      }
      break;
    }
    case 'V': { // monitor off: dark screen with a reflection
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#5a3a1e', px, py + 8, T, 8);
      rect(g, '#22262c', px + 3, py + 1, 10, 8);
      rect(g, '#0e1014', px + 4, py + 2, 8, 6);
      rect(g, '#2c3038', px + 5, py + 3, 2, 1);
      rect(g, '#22262c', px + 7, py + 9, 2, 1);
      break;
    }
    case 'X': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#5a3a1e', px, py + 8, T, 8);
      rect(g, '#22262c', px + 3, py + 1, 10, 8);
      const glow = 0.6 + 0.4 * Math.sin(t * 3 + tx);
      g.fillStyle = `rgba(90,220,160,${glow})`;
      g.fillRect(px + 4, py + 2, 8, 6);
      rect(g, '#22262c', px + 7, py + 9, 2, 1);
      break;
    }
    case 'k': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#c8a070', px, py + 2, T, 12);
      rect(g, '#e0bc88', px, py + 2, T, 4);
      rect(g, '#9a7448', px, py + 13, T, 2);
      break;
    }
    case 'B': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#5a3a1e', px + 1, py, 14, T);
      rect(g, '#f4f4f4', px + 2, py + 1, 12, 5);
      rect(g, '#4a7ad0', px + 2, py + 6, 12, 9);
      rect(g, '#6a9af0', px + 2, py + 6, 12, 2);
      break;
    }
    case 'P': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#a0522d', px + 4, py + 9, 8, 6);
      g.fillStyle = '#2e8b3a';
      g.beginPath(); g.arc(px + 8, py + 6, 5, 0, Math.PI * 2); g.fill();
      rect(g, '#4aba4a', px + 6, py + 3, 2, 2);
      break;
    }
    case 'Y': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#5a3a1e', px + 1, py, 14, T);
      rect(g, '#3a2410', px + 2, py + 1, 12, 14);
      const cs = ['#c03030', '#3070c0', '#30a050', '#d0a030', '#8040a0'];
      for (let r = 0; r < 3; r++) {
        rect(g, '#5a3a1e', px + 2, py + 5 + r * 5, 12, 1);
        for (let i = 0; i < 5; i++) {
          if (hash(tx, ty, r * 7 + i) > 0.25) rect(g, cs[Math.floor(hash(tx, ty, r * 9 + i + 1) * 5)], px + 3 + i * 2, py + 1 + r * 5, 1, 4);
        }
      }
      break;
    }
    case 'F': {
      drawTile(g, '.', px, py, tx, ty, t, base);
      rect(g, '#8a6a40', px, py + 6, T, 2);
      rect(g, '#8a6a40', px, py + 11, T, 2);
      rect(g, '#6a4a28', px + 2, py + 3, 3, 13);
      rect(g, '#6a4a28', px + 11, py + 3, 3, 13);
      break;
    }
    case 'C': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#111', px + 2, py + 12, 3, 3);
      rect(g, '#111', px + 11, py + 12, 3, 3);
      rect(g, '#b02828', px, py + 5, T, 8);
      rect(g, '#d84040', px + 3, py + 1, 10, 5);
      rect(g, '#9ad0f0', px + 4, py + 2, 8, 3);
      rect(g, '#ffe080', px, py + 7, 2, 2);
      rect(g, '#ffe080', px + 14, py + 7, 2, 2);
      break;
    }
    case 'j': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#2a2a30', px + 7, py + 3, 2, 13);
      rect(g, '#ffe9a0', px + 5, py, 6, 3);
      break;
    }
    case 'v': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#4a5058', px + 6, py, 4, T);
      break;
    }
    case 'Q': {
      drawTile(g, base, px, py, tx, ty, t, base);
      rect(g, '#2a2e36', px, py, T, 2);
      for (let i = 0; i < 4; i++) rect(g, '#8a929c', px + 1 + i * 4, py, 2, T);
      rect(g, '#5a626c', px, py + 7, T, 2);
      break;
    }
    default:
      rect(g, '#ff00ff', px, py, T, T);
  }
}

// ---------- Objects ----------
export function drawObject(g: CanvasRenderingContext2D, kind: string, px: number, py: number, t: number, extra?: { color?: string; active?: boolean; tx?: number; ty?: number }) {
  switch (kind) {
    case 'item': {
      const b = Math.sin(t * 3) * 1;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.ellipse(px + 8, py + 14, 4, 1.5, 0, 0, Math.PI * 2); g.fill();
      rect(g, '#7a4a20', px + 4, py + 6 + b, 8, 8);
      rect(g, '#a86a30', px + 5, py + 7 + b, 6, 6);
      rect(g, '#5a3010', px + 6, py + 4 + b, 4, 2);
      if (Math.sin(t * 5) > 0.3) { rect(g, '#fff6a0', px + 12, py + 2 + b, 1, 3); rect(g, '#fff6a0', px + 11, py + 3 + b, 3, 1); }
      break;
    }
    case 'sample': {
      const b = Math.sin(t * 2.5) * 1;
      g.fillStyle = `rgba(150,240,60,${0.25 + 0.15 * Math.sin(t * 4)})`;
      g.beginPath(); g.arc(px + 8, py + 9, 6, 0, Math.PI * 2); g.fill();
      rect(g, '#d0e8f0', px + 6, py + 3 + b, 4, 10);
      rect(g, '#7adf2a', px + 6, py + 7 + b, 4, 6);
      rect(g, '#5a5a5a', px + 5, py + 2 + b, 6, 2);
      break;
    }
    case 'paper': {
      rect(g, '#f4f0e0', px + 3, py + 5, 10, 8);
      rect(g, '#9a9488', px + 5, py + 7, 6, 1);
      rect(g, '#9a9488', px + 5, py + 9, 5, 1);
      // same "+" sparkle as the other items
      if (Math.sin(t * 5) > 0.3) { rect(g, '#fff6a0', px + 12, py + 1, 1, 3); rect(g, '#fff6a0', px + 11, py + 2, 3, 1); }
      break;
    }
    case 'sign': {
      rect(g, '#5a3a1e', px + 7, py + 8, 2, 8);
      rect(g, '#8a5a30', px + 2, py + 2, 12, 7);
      rect(g, '#c09060', px + 3, py + 3, 10, 5);
      break;
    }
    case 'valve': {
      const ok = extra?.active;
      rect(g, '#4a5058', px + 6, py, 4, T);
      g.strokeStyle = ok ? '#3ad060' : '#e03030';
      g.lineWidth = 2;
      g.beginPath(); g.arc(px + 8, py + 8, 5, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(px + 3, py + 8); g.lineTo(px + 13, py + 8); g.moveTo(px + 8, py + 3); g.lineTo(px + 8, py + 13); g.stroke();
      if (!ok && Math.sin(t * 8) > 0) { rect(g, '#9adf3a', px + 12, py + 12, 2, 2); }
      break;
    }
    case 'monster': {
      const color = extra?.color ?? '#402850';
      const b = Math.sin(t * 2.2 + px) * 1.5;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(px + 8, py + 15, 6, 2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = color;
      g.beginPath(); g.ellipse(px + 8, py + 9 + b * 0.5, 7, 6 - b * 0.3, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(px + 3, py + 6 + b); g.lineTo(px + 4, py + 1 + b); g.lineTo(px + 7, py + 5 + b); g.fill();
      g.beginPath(); g.moveTo(px + 13, py + 6 + b); g.lineTo(px + 12, py + 1 + b); g.lineTo(px + 9, py + 5 + b); g.fill();
      const blink = Math.sin(t * 1.3 + px) > 0.95;
      if (!blink) { rect(g, '#ffe040', px + 5, py + 7 + b, 2, 2); rect(g, '#ffe040', px + 9, py + 7 + b, 2, 2); }
      break;
    }
    case 'boss': {
      const color = extra?.color ?? '#2a1838';
      const b = Math.sin(t * 1.6) * 2;
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.beginPath(); g.ellipse(px + 8, py + 15, 12, 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = color;
      g.beginPath(); g.ellipse(px + 8, py + 5 + b * 0.5, 13, 10, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(px - 6, py + 2 + b); g.lineTo(px - 10, py - 10 + b); g.lineTo(px + 2, py - 2 + b); g.fill();
      g.beginPath(); g.moveTo(px + 22, py + 2 + b); g.lineTo(px + 26, py - 10 + b); g.lineTo(px + 14, py - 2 + b); g.fill();
      rect(g, '#ff3030', px + 3, py + 2 + b, 3, 2);
      rect(g, '#ff3030', px + 10, py + 2 + b, 3, 2);
      break;
    }
    case 'eyes': {
      // just the eyes, with a thin glow around each one (like someone watching from the dark)
      if (Math.sin(t * 0.9) > 0.92) break; // blink
      for (const ox of [3, 10]) {
        rect(g, 'rgba(255,40,40,0.28)', px + ox - 1, py + 5, 5, 4);
        rect(g, '#ff3030', px + ox, py + 6, 3, 2);
        rect(g, '#ffb0a0', px + ox + 1, py + 6, 1, 1);
      }
      break;
    }
    case 'oil_lamp': {
      // Seu Zé's oil lamp on the ground: metal base and cap, glass with a flickering flame
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(px + 8, py + 14, 4, 1.2, 0, 0, Math.PI * 2); g.fill();
      rect(g, '#1a1410', px + 6, py + 3, 5, 1); // handle
      rect(g, '#1a1410', px + 5, py + 4, 7, 2);
      rect(g, '#6a4a28', px + 6, py + 4, 5, 1); // cap
      rect(g, '#1a1410', px + 5, py + 6, 7, 6);
      rect(g, 'rgba(255,220,150,0.55)', px + 6, py + 6, 5, 5); // glass
      const fl = Math.sin(t * 13) > 0 ? 1 : 0;
      rect(g, '#ffb040', px + 8, py + 8 - fl, 1, 2 + fl); // flame
      rect(g, '#fff4c0', px + 8, py + 9, 1, 1);
      rect(g, '#1a1410', px + 4, py + 12, 9, 2);
      rect(g, '#7a5a30', px + 5, py + 12, 7, 1); // base
      break;
    }
    case 'flashlight': {
      // flashlight lying on the floor: yellow body, silver head and lens
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(px + 8, py + 13, 6, 1.5, 0, 0, Math.PI * 2); g.fill();
      rect(g, '#1a1a1a', px + 2, py + 7, 9, 5);
      rect(g, '#e0b020', px + 3, py + 8, 7, 3);
      rect(g, '#f4d060', px + 3, py + 8, 7, 1);
      rect(g, '#c03030', px + 6, py + 7, 2, 1); // button
      rect(g, '#1a1a1a', px + 10, py + 6, 5, 7);
      rect(g, '#a8b0b8', px + 11, py + 7, 3, 5);
      rect(g, '#e8f0f4', px + 11, py + 7, 3, 1);
      rect(g, '#fff6c0', px + 14, py + 8, 1, 3); // lens
      if (Math.sin(t * 5) > 0.4) { rect(g, '#fff6a0', px + 2, py + 2, 1, 3); rect(g, '#fff6a0', px + 1, py + 3, 3, 1); }
      break;
    }
    case 'batteries': {
      // two batteries standing up
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.beginPath(); g.ellipse(px + 8, py + 14, 5, 1.5, 0, 0, Math.PI * 2); g.fill();
      for (const dx of [4, 9]) {
        const x = px + dx; // position on the map (not on screen)
        rect(g, '#111111', x - 1, py + 4, 5, 10);
        rect(g, '#2a2a2a', x, py + 5, 3, 8);
        rect(g, '#d08a2a', x, py + 5, 3, 3); // copper band
        rect(g, '#f0b050', x, py + 5, 1, 3);
        rect(g, '#c0c4c8', x + 1, py + 3, 1, 2); // positive terminal
        rect(g, '#606468', x, py + 12, 3, 1);
      }
      if (Math.sin(t * 5 + 1) > 0.4) { rect(g, '#fff6a0', px + 13, py + 2, 1, 3); rect(g, '#fff6a0', px + 12, py + 3, 3, 1); }
      break;
    }
    case 'debris': {
      // fallen box, barrel or piece of pipe, depending on the position
      // picked by the position ON THE MAP (tx, ty), not on screen: otherwise it changes as the camera moves
      const type = Math.floor(hash(extra?.tx ?? 0, extra?.ty ?? 0, 7) * 3);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(px + 8, py + 14, 7, 2, 0, 0, Math.PI * 2); g.fill();
      if (type === 0) {
        rect(g, '#5a3a1c', px + 1, py + 3, 14, 11);
        rect(g, '#7c522a', px + 2, py + 4, 12, 9);
        g.strokeStyle = '#5a3a1c'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(px + 2.5, py + 4.5); g.lineTo(px + 13.5, py + 12.5); g.stroke();
        rect(g, '#3a2410', px + 9, py + 3, 2, 2); // broken corner
      } else if (type === 1) {
        rect(g, '#3a4a3a', px + 3, py + 2, 10, 12);
        rect(g, '#566a56', px + 4, py + 2, 3, 12);
        rect(g, '#22302a', px + 3, py + 5, 10, 1);
        rect(g, '#22302a', px + 3, py + 10, 10, 1);
        rect(g, '#7adf2a', px + 9, py + 12, 3, 2); // leak
      } else {
        rect(g, '#4a5058', px, py + 6, 16, 6);
        rect(g, '#6a737c', px, py + 7, 16, 2);
        rect(g, '#2c3036', px + 5, py + 5, 2, 8);
        rect(g, '#8a5a2a', px + 11, py + 8, 2, 2);
      }
      break;
    }
    case 'switch': {
      // pillar in the middle of the path: base, column and panel with warning stripes, lever and light
      const isOn = extra?.active;
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath(); g.ellipse(px + 8, py + 15, 6, 2, 0, 0, Math.PI * 2); g.fill();
      rect(g, '#2a2a30', px + 3, py + 12, 10, 4); // base
      rect(g, '#4a4a52', px + 4, py + 12, 8, 1);
      rect(g, '#3a3a42', px + 6, py + 4, 4, 8); // column
      rect(g, '#5a5a64', px + 6, py + 4, 1, 8);
      rect(g, '#1a1a1e', px + 2, py - 6, 12, 11); // panel
      for (let i = 0; i < 6; i++) rect(g, i % 2 ? '#1a1a1e' : '#e8c030', px + 3 + i * 2, py - 5, 2, 2); // warning stripes
      rect(g, '#d8d2c0', px + 5, py - 2, 6, 6); // switch plate
      rect(g, isOn ? '#6a6658' : '#3a3830', px + 7, isOn ? py - 1 : py + 1, 2, 3); // lever
      const blinkOn = !isOn && Math.sin(t * 5) > 0;
      rect(g, isOn ? '#3ad060' : blinkOn ? '#ff4040' : '#601818', px + 12, py - 3, 1, 2); // light
      break;
    }
    case 'metal_door': {
      rect(g, '#5a626c', px + 1, py, 14, T);
      rect(g, '#7a848e', px + 2, py + 1, 12, 14);
      rect(g, '#4a525c', px + 7, py + 1, 2, 14);
      const on = extra?.active;
      rect(g, on ? '#3ad060' : (Math.sin(t * 4) > 0 ? '#e03030' : '#801818'), px + 11, py + 6, 3, 3);
      break;
    }
  }
}
