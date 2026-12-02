// Story scenes in pixel art, drawn in code (192×108 drawing space, rendered at 2× = 384×216).
// Each scene has a static part (drawn once) and a light animation on top.
import { detailed, scaled } from './backgrounds';

/** Size of the classic drawing space; the scenes are rendered at twice this (CW×CH) in high detail. */
const BCW = 192;
const BCH = 108;
export const CW = BCW * 2;
export const CH = BCH * 2;

type G = CanvasRenderingContext2D;

export interface Scene {
  background: (g: G) => void;
  anim?: (g: G, t: number) => void;
  flipped?: boolean; // drawn upside down (view of someone going down the stairs)
}

const r = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const p = (g: G, c: string, x: number, y: number) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };

/** Checkerboard fill (dithering), for shadows and smooth transitions without gradients. */
function checker(g: G, c: string, x: number, y: number, w: number, h: number, phase = 0) {
  g.fillStyle = c;
  for (let yy = y; yy < y + h; yy++) for (let xx = x + ((yy + phase) % 2); xx < x + w; xx += 2) g.fillRect(xx, yy, 1, 1);
}

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** Horizontal color bands ("pixelated" sky) with dithering at the seams. */
function bands(g: G, colors: string[], y0: number, y1: number) {
  const h = (y1 - y0) / colors.length;
  colors.forEach((c, i) => r(g, c, 0, Math.round(y0 + i * h), BCW, Math.ceil(h)));
  colors.forEach((c, i) => { if (i) checker(g, c, 0, Math.round(y0 + i * h) - 1, BCW, 1, i); });
}

/** Full moon with craters, pixel by pixel. */
function moon(g: G, cx: number, cy: number, rad: number) {
  const R = rnd(11);
  const cr = Array.from({ length: 7 }, () => ({ x: (R() - 0.5) * 1.2, y: (R() - 0.5) * 1.2, r: 0.15 + R() * 0.25 }));
  for (let y = -rad; y <= rad; y++) {
    for (let x = -rad; x <= rad; x++) {
      const d = Math.hypot(x, y) / rad;
      if (d > 1) continue;
      let c = '#dfe3f6';
      if (cr.some((k) => Math.hypot(x / rad - k.x, y / rad - k.y) < k.r)) c = '#b9c0e0';
      if (d > 0.86 && (x + y) % 2 === 0) c = '#aab2d6';
      p(g, c, cx + x, cy + y);
    }
  }
}

function stars(g: G, t: number, seed: number, y1: number, avoid?: [number, number, number]) {
  const R = rnd(seed);
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(R() * BCW);
    const y = Math.floor(R() * y1);
    const f = R() * 6;
    if (avoid && Math.hypot(x - avoid[0], y - avoid[1]) < avoid[2]) continue;
    const v = Math.sin(t * 1.6 + f);
    if (v > -0.4) p(g, v > 0.75 ? '#ffffff' : '#8f98c8', x, y);
  }
}

// ---------------------------------------------------------------- Hospital
const doctorScene: Scene = {
  background(g) {
    // wall and baseboard
    r(g, '#a9c9c4', 0, 0, BCW, 72);
    checker(g, '#9dbdb8', 0, 0, BCW, 72);
    r(g, '#cfe3df', 0, 0, BCW, 3);
    r(g, '#7d9c98', 0, 66, BCW, 6);
    // tiled floor
    r(g, '#8ea4a8', 0, 72, BCW, 36);
    for (let y = 72; y < BCH; y += 9) r(g, '#7c9296', 0, y, BCW, 1);
    for (let x = 0; x < BCW; x += 16) r(g, '#7c9296', x + ((x / 16) % 2) * 4, 72, 1, 36);
    // ceiling light
    r(g, '#f4fbff', 84, 3, 40, 3);
    checker(g, '#e6f2f0', 76, 6, 56, 6);
    // night window
    r(g, '#e9f1f1', 14, 12, 44, 36);
    r(g, '#111a33', 17, 15, 38, 10);
    r(g, '#17213c', 17, 25, 38, 10);
    r(g, '#1e2a49', 17, 35, 38, 10);
    checker(g, '#17213c', 17, 24, 38, 1);
    checker(g, '#1e2a49', 17, 34, 38, 1, 1);
    moon(g, 44, 23, 5);
    [[22, 19], [30, 31], [21, 38], [52, 37]].forEach(([x, y]) => p(g, '#ffffff', x, y));
    r(g, '#e9f1f1', 35, 15, 2, 30);
    r(g, '#e9f1f1', 17, 29, 38, 2);
    r(g, '#c2d0d0', 12, 48, 48, 3);
    // IV stand
    r(g, '#9aa4ac', 70, 18, 2, 66);
    r(g, '#9aa4ac', 64, 84, 14, 2);
    r(g, '#dff3ff', 65, 20, 10, 12);
    r(g, '#9ee0c4', 66, 25, 8, 6);
    r(g, '#ffffff', 66, 21, 2, 3);
    // bed
    r(g, '#6f7c86', 84, 50, 3, 34);
    r(g, '#6f7c86', 166, 62, 3, 22);
    r(g, '#8d9aa4', 84, 74, 85, 4);
    r(g, '#f3f6f6', 87, 64, 79, 10);
    r(g, '#ffffff', 89, 58, 18, 8); // pillow
    r(g, '#5d8fcb', 100, 62, 66, 11); // blanket
    r(g, '#4a79b3', 100, 70, 66, 3);
    checker(g, '#6d9fdb', 102, 62, 60, 2);
    // patient
    r(g, '#3c2a1e', 92, 54, 11, 4);
    r(g, '#e2b48e', 93, 57, 10, 7);
    r(g, '#c8977a', 96, 60, 5, 1); // closed eyes
    r(g, '#e2b48e', 104, 63, 8, 3); // arm with the IV line
    // IV tube down to the arm
    g.strokeStyle = '#cfe8f0';
    g.beginPath(); g.moveTo(70.5, 32); g.quadraticCurveTo(80, 60, 107, 64); g.stroke();
    // heart monitor
    r(g, '#59636c', 176, 46, 2, 38);
    r(g, '#2b333a', 162, 24, 28, 22);
    r(g, '#08160e', 164, 26, 24, 16);
    r(g, '#59636c', 166, 43, 4, 2);
    // doctor
    const mx = 120;
    r(g, '#1b1f2a', mx + 3, 98, 6, 3); r(g, '#1b1f2a', mx + 12, 98, 6, 3); // shoes
    r(g, '#3a4458', mx + 4, 84, 5, 14); r(g, '#3a4458', mx + 12, 84, 5, 14); // trousers
    r(g, '#f4f8f8', mx, 52, 21, 36); // lab coat
    r(g, '#cdd8dc', mx + 15, 52, 6, 36);
    r(g, '#cdd8dc', mx + 10, 60, 1, 26);
    r(g, '#7fb3d6', mx + 7, 52, 7, 6); // shirt
    r(g, '#283044', mx + 10, 54, 1, 8); // tie
    g.strokeStyle = '#2a2f38'; // stethoscope
    g.beginPath(); g.moveTo(mx + 6, 53); g.quadraticCurveTo(mx + 5, 66, mx + 9, 68); g.moveTo(mx + 15, 53); g.quadraticCurveTo(mx + 16, 66, mx + 12, 68); g.stroke();
    r(g, '#b8c0c8', mx + 9, 68, 3, 3);
    r(g, '#e8b890', mx + 7, 40, 8, 11); // face
    r(g, '#d39f7c', mx + 7, 48, 8, 2);
    r(g, '#5a5a62', mx + 6, 37, 10, 5); // gray hair
    r(g, '#5a5a62', mx + 6, 40, 2, 4);
    p(g, '#2a2020', mx + 9, 44); p(g, '#2a2020', mx + 13, 44);
    r(g, '#8a5a30', mx - 2, 62, 8, 11); // clipboard
    r(g, '#f4f0e0', mx - 1, 64, 6, 8);
    r(g, '#e8b890', mx + 2, 70, 4, 3); // hand
  },
  anim(g, t) {
    // ECG line running
    r(g, '#08160e', 164, 26, 24, 16);
    const phase = Math.floor(t * 14) % 24;
    for (let x = 0; x < 24; x++) {
      const k = (x + phase) % 24;
      let y = 34;
      if (k === 8) y = 30; else if (k === 9) y = 27; else if (k === 10) y = 38; else if (k === 11) y = 33;
      p(g, x > 20 ? '#1d6b3a' : '#4dff8a', 164 + x, y);
    }
    // IV drip
    const d = (t * 1.2) % 1;
    r(g, '#dff3ff', 69, 32, 4, 6);
    if (d < 0.7) p(g, '#9ee0c4', 70, 33 + Math.floor(d * 6));
  },
};

// ---------------------------------------------------------------- Moon over the factory
const moonScene: Scene = {
  background(g) {
    bands(g, ['#05061a', '#080a22', '#0c0f2a', '#111533', '#171b3c', '#1e2346', '#262b50'], 0, 80);
    const halo = g.createRadialGradient(132, 30, 16, 132, 30, 48);
    halo.addColorStop(0, 'rgba(170,180,230,0.3)');
    halo.addColorStop(1, 'rgba(170,180,230,0)');
    g.fillStyle = halo;
    g.fillRect(0, 0, BCW, 80);
    moon(g, 132, 30, 17);
    // hill
    r(g, '#0d0f1d', 0, 80, BCW, 28);
    // factory silhouette
    const s = '#06070f';
    r(g, s, 14, 52, 70, 30);      // main shed
    for (let i = 0; i < 5; i++) { g.fillStyle = s; g.beginPath(); g.moveTo(14 + i * 14, 52); g.lineTo(21 + i * 14, 44); g.lineTo(28 + i * 14, 52); g.fill(); } // sawtooth roof
    r(g, s, 84, 62, 36, 20);      // annex
    r(g, s, 30, 22, 7, 32);       // tall chimney
    r(g, s, 28, 20, 11, 3);
    r(g, s, 96, 40, 5, 24);       // short chimney
    // broken windows with a greenish glow
    for (let i = 0; i < 6; i++) {
      const wx = 19 + i * 10;
      r(g, i === 2 ? '#3b5a24' : '#141826', wx, 60, 5, 6);
      if (i === 2) p(g, '#7fb03a', wx + 1, 61);
    }
    r(g, '#141826', 90, 68, 6, 5);
    r(g, '#1c2a18', 104, 68, 6, 5);
    // fence
    for (let x = 0; x < BCW; x += 9) r(g, '#03040a', x, 84, 1, 10);
    r(g, '#03040a', 0, 86, BCW, 1);
    r(g, '#03040a', 0, 90, BCW, 1);
    // brush
    const R = rnd(5);
    for (let x = 0; x < BCW; x++) r(g, '#04050b', x, 108 - 4 - Math.floor(R() * 6), 1, 10);
  },
  anim(g, t) {
    stars(g, t, 21, 46, [132, 30, 24]);
    // greenish smoke coming out of the chimney
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.35 + i / 6) % 1;
      const x = 33 + Math.sin(k * 5 + i) * 3 + k * 16;
      const y = 19 - k * 22;
      const a = (1 - k) * 0.55;
      g.fillStyle = `rgba(120,170,90,${a})`;
      const w = 3 + Math.floor(k * 6);
      g.fillRect(Math.round(x), Math.round(y), w, Math.max(2, w - 2));
    }
  },
};

// ---------------------------------------------------------------- Sewer pipes
const PIPES = [{ x: 74, y: 42, rad: 17 }, { x: 116, y: 50, rad: 17 }];
const sewerScene: Scene = {
  background(g) {
    // dirt bank with dry brush
    bands(g, ['#5a4320', '#664c24', '#73562a', '#6a4f26'], 0, 72);
    const R = rnd(9);
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(R() * BCW);
      const y = Math.floor(R() * 70);
      const c = ['#8a6a2c', '#a07c34', '#4a3618', '#b08c40'][Math.floor(R() * 4)];
      r(g, c, x, y, 1, 1 + Math.floor(R() * 3));
    }
    // pipe bodies (they run to the right)
    for (const c of PIPES) {
      r(g, '#8b9299', c.x, c.y - c.rad, BCW - c.x, c.rad * 2);
      r(g, '#a9b0b6', c.x, c.y - c.rad + 2, BCW - c.x, 4);
      r(g, '#6d747b', c.x, c.y + c.rad - 5, BCW - c.x, 5);
      checker(g, '#7d848b', c.x, c.y - 2, BCW - c.x, 8);
      r(g, '#5b6168', c.x + 30, c.y - c.rad, 2, c.rad * 2); // joint
      // pipe mouth
      for (let y = -c.rad; y <= c.rad; y++) {
        for (let x = -c.rad; x <= c.rad; x++) {
          const d = Math.hypot(x * 1.25, y) / c.rad;
          if (d > 1) continue;
          let col = '#c5cacd';
          if (d < 0.82) col = d < 0.55 ? '#101410' : '#1d241c';
          if (d < 0.82 && y > c.rad * 0.35) col = '#2f4a1c'; // sludge at the bottom
          p(g, col, c.x + x, c.y + y);
        }
      }
    }
    // river
    bands(g, ['#2e3f2a', '#28382a', '#223228', '#1c2a24'], 72, 108);
  },
  anim(g, t) {
    // greenish stream pouring from the pipes
    for (const c of PIPES) {
      const x0 = c.x - 6;
      const y0 = c.y + c.rad - 6;
      for (let i = 0; i < 26; i++) {
        const k = i / 26;
        const yy = y0 + k * (78 - y0);
        const xx = x0 - k * k * 14;
        const w = 9 + Math.floor(k * 4);
        for (let j = 0; j < w; j++) {
          const v = Math.sin(t * 9 + i * 1.7 + j * 2.3);
          const col = v > 0.6 ? '#d8f0a0' : v > -0.2 ? '#8fc040' : '#5f8a2a';
          p(g, col, Math.round(xx + j - w / 2), Math.round(yy));
        }
      }
    }
    // foam and bubbles in the river
    for (let i = 0; i < 70; i++) {
      const x = (i * 37 + Math.floor(t * 20)) % 150;
      const y = 74 + ((i * 13) % 26);
      if (Math.sin(t * 4 + i) > 0.1) p(g, i % 3 ? '#9cc26a' : '#e8f4c8', x, y);
    }
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.8 + i * 0.37) % 1;
      if (ph < 0.6) p(g, '#b8e070', 40 + i * 22, 96 - Math.floor(ph * 6));
    }
  },
};

// ---------------------------------------------------------------- Factory hall
const VP = { x: 96, y: 50 };
const hallScene: Scene = {
  background(g) {
    r(g, '#0b0b0f', 0, 0, BCW, BCH);
    // floor in perspective
    g.fillStyle = '#26262c';
    g.beginPath(); g.moveTo(0, BCH); g.lineTo(BCW, BCH); g.lineTo(VP.x + 26, VP.y + 16); g.lineTo(VP.x - 26, VP.y + 16); g.fill();
    for (let i = 1; i < 9; i++) {
      const y = VP.y + 16 + (BCH - VP.y - 16) * (i / 9) ** 1.6;
      r(g, '#1d1d22', 0, Math.round(y), BCW, 1);
    }
    // ceiling
    g.fillStyle = '#141418';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(BCW, 0); g.lineTo(VP.x + 26, VP.y - 22); g.lineTo(VP.x - 26, VP.y - 22); g.fill();
    // ceiling beams
    for (let i = 0; i < 6; i++) {
      const k = (i / 6) ** 1.5;
      const y = Math.round(VP.y - 22 - (VP.y - 22) * (1 - k));
      const half = 26 + (BCW / 2 - 26) * (1 - k);
      r(g, '#22222a', Math.round(VP.x - half), y, Math.round(half * 2), 2);
    }
    // back wall with a dark door
    r(g, '#1c1c22', VP.x - 26, VP.y - 22, 52, 38);
    r(g, '#050507', VP.x - 6, VP.y - 4, 12, 20);
    // pillars on both sides, receding into the distance
    for (let i = 0; i < 5; i++) {
      const k = (i / 5) ** 1.3;
      const s = 1 - k * 0.82;
      const off = 26 + (BCW / 2 - 26) * s;
      const h = (VP.y + 16 - (VP.y - 22)) + 80 * s;
      const top = VP.y - 22 - 46 * s;
      const w = Math.max(2, Math.round(14 * s));
      const color = ['#3a3a42', '#33333a', '#2c2c33', '#26262c', '#212127'][i];
      r(g, color, Math.round(VP.x - off), Math.round(top), w, Math.round(h));
      r(g, color, Math.round(VP.x + off - w), Math.round(top), w, Math.round(h));
      checker(g, '#1a1a1f', Math.round(VP.x - off + w - 2), Math.round(top), 2, Math.round(h));
    }
    // broken skylight
    r(g, '#2b3350', 70, 6, 44, 8);
    r(g, '#4a5680', 72, 7, 12, 6);
    r(g, '#0b0b0f', 88, 6, 3, 8);
    r(g, '#0b0b0f', 100, 6, 2, 8);
    // debris and a fallen chair
    r(g, '#33333a', 40, 92, 14, 4); r(g, '#3d3d45', 44, 90, 6, 2);
    r(g, '#2e2e35', 140, 96, 18, 5); r(g, '#38383f', 146, 93, 8, 3);
    r(g, '#4a4036', 112, 80, 10, 2); r(g, '#4a4036', 112, 80, 2, 8); r(g, '#4a4036', 120, 82, 2, 7); r(g, '#4a4036', 114, 74, 2, 6);
    // puddle with green glow
    for (let x = -14; x <= 14; x++) for (let y = -3; y <= 3; y++) if ((x / 14) ** 2 + (y / 3) ** 2 < 1) p(g, (x + y) % 2 ? '#2a4a20' : '#36602a', 74 + x, 100 + y);
  },
  anim(g, t) {
    // moonbeam coming down from the skylight
    g.fillStyle = 'rgba(170,185,235,0.13)';
    g.beginPath(); g.moveTo(72, 14); g.lineTo(112, 14); g.lineTo(130, 100); g.lineTo(60, 100); g.fill();
    g.fillStyle = 'rgba(170,185,235,0.08)';
    g.beginPath(); g.moveTo(76, 14); g.lineTo(104, 14); g.lineTo(118, 100); g.lineTo(72, 100); g.fill();
    // dust floating in the beam
    for (let i = 0; i < 18; i++) {
      const k = (t * 0.05 + i * 0.071) % 1;
      const x = 70 + ((i * 29) % 50) + Math.sin(t + i) * 3 + k * 10;
      const y = 16 + k * 84;
      p(g, 'rgba(220,228,255,0.8)', Math.round(x), Math.round(y));
    }
    // puddle reflection pulsing
    if (Math.sin(t * 2) > 0.3) { p(g, '#7fb03a', 70, 99); p(g, '#7fb03a', 79, 101); }
  },
};

// ---------------------------------------------------------------- Stairs to the basement
const stairsScene: Scene = {
  flipped: true,
  background(g) {
    r(g, '#060609', 0, 0, BCW, BCH);
    // step positions: near (top) steps are tall; far (bottom) ones get shorter and shorter
    const N = 13;
    const ys = Array.from({ length: N + 1 }, (_, i) => Math.round(102 * (1 - (1 - i / N) ** 1.8)));
    const edges = (y: number) => [Math.round(26 + y * 0.5), Math.round(166 - y * 0.5)];
    // slanted side walls following the stairs
    g.fillStyle = '#1b1b22';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(26, 0); g.lineTo(77, 102); g.lineTo(77, BCH); g.lineTo(0, BCH); g.fill();
    g.beginPath(); g.moveTo(BCW, 0); g.lineTo(166, 0); g.lineTo(115, 102); g.lineTo(115, BCH); g.lineTo(BCW, BCH); g.fill();
    // rows of blocks on the walls, following the perspective
    for (let i = 0; i < N; i++) {
      const [xl, xr] = edges(ys[i]);
      g.fillStyle = '#141419';
      g.beginPath(); g.moveTo(0, ys[i] + 6); g.lineTo(xl, ys[i]); g.lineTo(xl, ys[i] + 1); g.lineTo(0, ys[i] + 7); g.fill();
      g.beginPath(); g.moveTo(BCW, ys[i] + 6); g.lineTo(xr, ys[i]); g.lineTo(xr, ys[i] + 1); g.lineTo(BCW, ys[i] + 7); g.fill();
    }
    // steps: tread (light) + riser (dark), fading with distance
    for (let i = 0; i < N; i++) {
      const y0 = ys[i];
      const y1 = ys[i + 1];
      const [xl, xr] = edges(y0);
      const span = Math.max(1, y1 - y0);
      const floor = Math.max(1, Math.round(span * 0.4));
      const l = Math.max(12, 96 - i * 7);
      r(g, `rgb(${l},${l},${l + 8})`, xl, y0, xr - xl, floor);
      r(g, `rgb(${Math.round(l * 0.42)},${Math.round(l * 0.42)},${Math.round(l * 0.5)})`, xl, y0 + floor, xr - xl, span - floor);
      r(g, `rgb(${Math.min(255, l + 30)},${Math.min(255, l + 30)},${Math.min(255, l + 40)})`, xl, y0, xr - xl, 1); // lit edge
    }
    // handrail fixed to the left wall, with brackets
    g.strokeStyle = '#7a7f8a';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(6, 0); g.lineTo(64, 96); g.stroke();
    g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const k = i / 5 + 0.06;
      r(g, '#4a4e58', Math.round(6 + 58 * k) - 3, Math.round(96 * k) + 1, 3, 2);
    }
    // darkness at the bottom
    r(g, '#020203', 77, 102, 38, 6);
  },
  anim(g, t) {
    // flashlight beam swaying at the top of the stairs
    const lx = 96 + Math.sin(t * 1.3) * 10;
    const lg = g.createRadialGradient(lx, 14, 2, lx, 14, 46);
    lg.addColorStop(0, 'rgba(255,245,210,0.30)');
    lg.addColorStop(1, 'rgba(255,245,210,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, BCW, 70);
    // green glow down below
    const v = 0.3 + 0.12 * Math.sin(t * 1.5);
    const vg = g.createRadialGradient(96, 106, 2, 96, 106, 26);
    vg.addColorStop(0, `rgba(120,220,80,${v})`);
    vg.addColorStop(1, 'rgba(120,220,80,0)');
    g.fillStyle = vg;
    g.fillRect(56, 76, 80, 32);
    // eyes blinking in the dark
    if (Math.sin(t * 0.8) > 0.2 && Math.sin(t * 7) > -0.9) {
      p(g, '#ffd23a', 92, 104); p(g, '#ffd23a', 99, 104);
    }
  },
};

// High detail (2×): the indoor scenes are drawn at twice the size; the two outdoor ones get the map's new
// materials on the ground (tall grass under the moon; the river, its muddy bank and the sewage stain below the pipes).
export const SCENES: Record<string, Scene> = {
  doctor: scaled(doctorScene),
  moon: detailed('scene:moon', moonScene, ['............', ',,,,,,,,,,,,', ',,,,,,,,,,,,'], 'outdoor', 184, undefined, 'rgba(8,10,34,0.62)'),
  sewer: detailed('scene:sewer', sewerScene, ['============', '~~gg~~gg~~~~', '~~~~~~~~~~~~', '~~~~~~~~~~~~'], 'outdoor', 144, undefined, 'rgba(10,16,28,0.35)'),
  hall: scaled(hallScene),
  stairs: scaled(stairsScene),
};
