// Story scenes in pixel art, drawn in code (192×108 drawing space, rendered at 2× = 384×216).
// Each scene has a static part (drawn once) and a light animation on top.
import { detailed } from './backgrounds';
import { HD_SCENES } from './scenesHd';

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
const PIPES = [{ x: 62, y: 42, rad: 17 }, { x: 124, y: 50, rad: 17 }];
const sewerScene: Scene = {
  background(g) {
    // grassy bank (the same tall grass as the riverbank map), with a strip of mud at the waterline
    bands(g, ['#22381c', '#284222', '#2e4a26', '#2a4422'], 0, 66);
    const R = rnd(9);
    for (let i = 0; i < 520; i++) { // dark speckles between the tufts
      r(g, ['#1a2c16', '#203418'][Math.floor(R() * 2)], Math.floor(R() * BCW), Math.floor(R() * 64), 1, 1);
    }
    for (let i = 0; i < 150; i++) { // grass tufts: a "V" of three blades with a lighter tip
      const x = Math.floor(R() * BCW), y = 3 + Math.floor(R() * 62);
      const [dark, mid, light] = R() < 0.5 ? ['#2e4a24', '#3f6430', '#5a8440'] : ['#33522a', '#4a7234', '#6a9448'];
      r(g, dark, x - 1, y, 3, 1);
      r(g, mid, x - 2, y - 1, 1, 1); r(g, mid, x, y - 2, 1, 2); r(g, mid, x + 2, y - 1, 1, 1);
      r(g, light, x - 2, y - 2, 1, 1); r(g, light, x, y - 3, 1, 1); r(g, light, x + 2, y - 2, 1, 1);
    }
    bands(g, ['#3a3020', '#2e2618'], 66, 72);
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

// High detail: the indoor scenes (hospital, factory office, stairs) are redrawn natively at 2× in scenesHd.ts; the two
// outdoor ones get the map's new materials on the ground (tall grass under the moon; the river, its muddy bank and the
// sewage stain below the pipes).
export const SCENES: Record<string, Scene> = {
  doctor: HD_SCENES.doctor,
  moon: detailed('scene:moon', moonScene, ['............', ',,,,,,,,,,,,', ',,,,,,,,,,,,'], 'outdoor', 184, undefined, 'rgba(8,10,34,0.62)'),
  sewer: detailed('scene:sewer', sewerScene, ['============', '~~gg~~gg~~~~', '~~~~~~~~~~~~', '~~~~~~~~~~~~'], 'outdoor', 144, undefined, 'rgba(10,16,28,0.35)'),
  office: HD_SCENES.office,
  stairs: HD_SCENES.stairs,
};
