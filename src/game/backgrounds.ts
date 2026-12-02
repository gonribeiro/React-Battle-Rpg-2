// Pixel-art battle backgrounds, one for each area (256×176), in the same 16-bit style as the map tiles
// (tiles16.ts): textured surfaces, dithered shading, highlights and shadows. Static part drawn once +
// light animation on top. Also the pixel-art platforms the monsters stand on.
import type { Scene } from './scenes';
import { animTile32, drawSludge32, mapLayers, windLayer, type Style } from './tiles32';
import { setNeighbors } from './tiles16';

/** Size of the classic drawing space; the backgrounds are rendered at twice this (FW×FH) in high detail. */
const BW = 256;
const BH = 176;
export const FW = BW * 2;
export const FH = BH * 2;

type G = CanvasRenderingContext2D;
const r = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const p = (g: G, c: string, x: number, y: number) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
function checker(g: G, c: string, x: number, y: number, w: number, h: number, phase = 0) {
  g.fillStyle = c;
  for (let yy = y; yy < y + h; yy++) for (let xx = x + ((yy + phase) % 2); xx < x + w; xx += 2) g.fillRect(xx, yy, 1, 1);
}
function rnd(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
/** Horizontal color bands ("pixelated" gradient) with dithering at the seams. */
function bands(g: G, colors: string[], y0: number, y1: number, x0 = 0, w = BW) {
  const h = (y1 - y0) / colors.length;
  colors.forEach((c, i) => r(g, c, x0, Math.round(y0 + i * h), w, Math.ceil(h)));
  colors.forEach((c, i) => { if (i) { checker(g, c, x0, Math.round(y0 + i * h) - 2, w, 1, i); checker(g, colors[i - 1], x0, Math.round(y0 + i * h), w, 1, i + 1); } });
}
/** Darkens the top of an area with a fade (vignette from above). */
function fadeTop(g: G, y0: number, h: number, w = BW) {
  for (let i = 0; i < h; i++) {
    g.fillStyle = `rgba(0,0,0,${((1 - i / h) * 0.5).toFixed(3)})`;
    g.fillRect(0, y0 + i, w, 1);
  }
}
function moon(g: G, cx: number, cy: number, rad: number, base = '#e4e8f8', stain = '#bcc4e4', halo = '#2a3260') {
  // halo: dithered rings
  for (let y = -rad - 9; y <= rad + 9; y++) for (let x = -rad - 9; x <= rad + 9; x++) {
    const d = Math.hypot(x, y);
    if (d > rad + 1 && d < rad + 9 && (x + y) % 2 === 0 && (d < rad + 5 || (x * y) % 3 === 0)) p(g, halo, cx + x, cy + y);
  }
  const R = rnd(11);
  const cr = Array.from({ length: 6 }, () => ({ x: (R() - 0.5) * 1.2, y: (R() - 0.5) * 1.2, r: 0.15 + R() * 0.25 }));
  for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
    const d = Math.hypot(x, y) / rad;
    if (d > 1) continue;
    let c = base;
    if (cr.some((k) => Math.hypot(x / rad - k.x, y / rad - k.y) < k.r)) c = stain;
    if (d > 0.82 && x + y > 0 && (x + y) % 2 === 0) c = stain; // shaded limb at the bottom right
    p(g, c, cx + x, cy + y);
  }
}
function stars(g: G, t: number, seed: number, y1: number, color = '#8c94c8', n = 50) {
  const R = rnd(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(R() * BW);
    const y = Math.floor(R() * y1);
    const v = Math.sin(t * 1.6 + R() * 6);
    if (v > 0.85) { p(g, '#ffffff', x, y); p(g, color, x - 1, y); p(g, color, x + 1, y); p(g, color, x, y - 1); p(g, color, x, y + 1); }
    else if (v > -0.3) p(g, color, x, y);
  }
}
/** Silhouette whose top edge follows a noisy curve (hills, tree lines). */
function ridge(g: G, color: string, yBase: number, amp: number, bottom: number, seed: number, bumpy = 0) {
  const R = rnd(seed);
  const ph = [R() * 6, R() * 6, R() * 6];
  g.fillStyle = color;
  for (let x = 0; x < BW; x++) {
    let y = yBase + Math.sin(x * 0.021 + ph[0]) * amp + Math.sin(x * 0.067 + ph[1]) * amp * 0.4;
    if (bumpy) y -= Math.abs(Math.sin(x * 0.19 + ph[2])) * bumpy; // round tree crowns
    g.fillRect(x, Math.round(y), 1, bottom - Math.round(y));
  }
}
/** 16-bit concrete/brick blocks with a lit top edge and a dark bottom edge. */
function blocks(g: G, x0: number, y0: number, w: number, h: number, bw: number, bh: number, mortar: string, shades: string[], light: string, dark: string, seed: number) {
  r(g, mortar, x0, y0, w, h);
  const R = rnd(seed);
  for (let row = 0, y = y0; y < y0 + h; row++, y += bh) {
    const off = row % 2 ? Math.floor(bw / 2) : 0;
    for (let x = x0 - off; x < x0 + w; x += bw) {
      const bx = Math.max(x0, x + 1), ex = Math.min(x0 + w, x + bw);
      const hh = Math.min(bh - 1, y0 + h - y - 1);
      if (ex <= bx || hh <= 0) continue;
      r(g, shades[Math.floor(R() * shades.length)], bx, y + 1, ex - bx, hh);
      r(g, light, bx, y + 1, ex - bx, 1);
      r(g, dark, bx, y + hh, ex - bx, 1);
      if (R() > 0.8) p(g, dark, bx + Math.floor(R() * (ex - bx)), y + 2 + Math.floor(R() * Math.max(1, hh - 3))); // pits
    }
  }
}
function pipe(g: G, x: number, y: number, w: number, h: number, vertical = false) {
  r(g, '#3e444c', x, y, w, h);
  if (vertical) {
    r(g, '#5e6872', x + 1, y, 1, h); r(g, '#4c545e', x + 2, y, 1, h); r(g, '#2a2e34', x + w - 1, y, 1, h);
    for (let yy = y + 10; yy < y + h; yy += 26) { r(g, '#2a2e34', x - 1, yy, w + 2, 3); r(g, '#6a747e', x - 1, yy, w + 2, 1); p(g, '#8a949e', x, yy + 1); p(g, '#8a949e', x + w - 1, yy + 1); }
  } else {
    r(g, '#5e6872', x, y + 1, w, 1); r(g, '#4c545e', x, y + 2, w, 1); r(g, '#2a2e34', x, y + h - 1, w, 1);
    for (let xx = x + 12; xx < x + w; xx += 34) { r(g, '#2a2e34', xx, y - 1, 3, h + 2); r(g, '#6a747e', xx, y - 1, 1, h + 2); }
  }
}
function rust(g: G, x: number, y: number, len: number) {
  for (let i = 0; i < len; i++) p(g, i % 3 ? '#6a3c1c' : '#8a4e22', x + (i % 2), y + i);
}
function crate(g: G, x: number, y: number, w: number, h: number) {
  r(g, '#3a2412', x, y, w, h);
  r(g, '#6e4626', x + 1, y + 1, w - 2, h - 2);
  for (let yy = y + 1; yy < y + h - 1; yy += 4) { r(g, '#5e3a1e', x + 1, yy + 3, w - 2, 1); r(g, '#84582f', x + 1, yy, w - 2, 1); }
  r(g, '#4a2e16', x + 1, y + 1, 2, h - 2); r(g, '#4a2e16', x + w - 3, y + 1, 2, h - 2);
  g.strokeStyle = '#4a2e16'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 3, y + h - 3); g.lineTo(x + w - 3, y + 3); g.stroke(); g.lineWidth = 1;
  r(g, '#9a6c3c', x + 1, y + 1, w - 2, 1);
  for (const [a, b] of [[2, 2], [w - 3, 2], [2, h - 3], [w - 3, h - 3]]) p(g, '#c0c0c0', x + a, y + b); // nails
  r(g, 'rgba(0,0,0,0.35)', x + 2, y + h, w, 2); // shadow on the floor
}
function barrel(g: G, x: number, y: number) {
  r(g, '#1e2a22', x, y, 16, 22);
  r(g, '#2e4a34', x + 1, y + 1, 14, 20);
  r(g, '#3e6244', x + 3, y + 1, 3, 20); r(g, '#24382a', x + 11, y + 1, 3, 20);
  r(g, '#16201a', x, y + 5, 16, 2); r(g, '#16201a', x, y + 15, 16, 2);
  r(g, '#c8b020', x + 5, y + 9, 6, 4); p(g, '#1a1a1a', x + 7, y + 10); p(g, '#1a1a1a', x + 8, y + 11); // hazard label
  r(g, 'rgba(0,0,0,0.35)', x + 2, y + 22, 16, 2);
}

// ---------------------------------------------------------------- Riverbank (night)
const FACTORY_WINDOWS: [number, number][] = [[34, 76], [44, 76], [54, 76], [70, 74], [80, 74], [92, 79]];
const riverBg: Scene = {
  background(g) {
    bands(g, ['#05071a', '#080b22', '#0b0f29', '#0f1431', '#131939', '#181f42', '#1e264b', '#252e55'], 0, 98);
    moon(g, 198, 30, 13);
    ridge(g, '#151b38', 84, 4, 100, 3); // distant hills
    // factory on the far bank
    const s = '#0b0e1e';
    r(g, s, 26, 70, 80, 30);
    for (let i = 0; i < 5; i++) { g.fillStyle = s; g.beginPath(); g.moveTo(26 + i * 16, 70); g.lineTo(34 + i * 16, 62); g.lineTo(42 + i * 16, 70); g.fill(); } // sawtooth roof
    r(g, s, 40, 40, 6, 30); r(g, '#141830', 41, 40, 1, 30); r(g, s, 39, 39, 8, 2); // tall chimney
    r(g, s, 86, 52, 5, 18); r(g, s, 85, 51, 7, 2); // short chimney
    for (const [x, y] of FACTORY_WINDOWS) r(g, '#1c2a16', x, y, 4, 3);
    ridge(g, '#0d1228', 92, 2, 102, 7, 5); // tree line
    // river
    bands(g, ['#14305a', '#122b52', '#10264a', '#0e2142', '#0c1d3a'], 101, 127);
    const R = rnd(21);
    for (let i = 0; i < 26; i++) r(g, '#1d4170', Math.floor(R() * BW), 103 + Math.floor(R() * 22), 3 + Math.floor(R() * 6), 1);
    // near bank: dirt edge and night grass (same palette as the map, darkened)
    r(g, '#3a2c18', 0, 127, BW, 3); r(g, '#2a2012', 0, 130, BW, 1);
    bands(g, ['#1f4524', '#1c4021', '#193a1e', '#16341b', '#132e18'], 131, BH);
    for (let i = 0; i < 420; i++) p(g, i % 3 ? '#265229' : '#163519', Math.floor(R() * BW), 131 + Math.floor(R() * 45));
    for (let i = 0; i < 26; i++) { // tufts
      const x = Math.floor(R() * BW), y = 136 + Math.floor(R() * 38);
      r(g, '#13301a', x, y + 1, 3, 1); r(g, '#2c5e30', x, y - 1, 1, 2); r(g, '#3a7040', x + 1, y - 2, 1, 3); r(g, '#2c5e30', x + 2, y - 1, 1, 2);
    }
    for (let i = 0; i < 6; i++) { const x = Math.floor(R() * BW), y = 140 + Math.floor(R() * 32); r(g, '#3c3e44', x, y, 4, 3); r(g, '#55585f', x, y, 3, 1); r(g, '#26282c', x, y + 3, 4, 1); } // stones
    for (let i = 0; i < 5; i++) r(g, ['#b8a85a', '#c0c0c8', '#b07890'][i % 3], Math.floor(R() * BW), 142 + Math.floor(R() * 30), 2, 2); // dim flowers
  },
  anim(g, t) {
    stars(g, t, 3, 64);
    // sick green light flickering in the factory windows, and smoke from the chimney
    FACTORY_WINDOWS.forEach(([x, y], i) => { if (Math.sin(t * 2.3 + i * 1.7) > -0.4) r(g, Math.sin(t * 5 + i) > 0.6 ? '#9adf3a' : '#5c8a2a', x, y, 4, 3); });
    for (let i = 0; i < 6; i++) {
      const k = (t * 0.08 + i / 6) % 1;
      g.fillStyle = `rgba(110,150,90,${(0.35 * (1 - k)).toFixed(2)})`;
      g.fillRect(Math.round(43 + k * 26 + Math.sin(t + i) * 2) - 2, Math.round(38 - k * 34) - 1, 5 + Math.round(k * 4), 3);
    }
    // moon reflection trembling on the water
    for (let i = 0; i < 10; i++) {
      const w = 12 - i + (Math.sin(t * 3 + i) > 0 ? 2 : 0);
      r(g, i % 3 ? 'rgba(220,226,255,0.55)' : 'rgba(255,255,255,0.75)', 198 - w / 2 + Math.round(Math.sin(t * 2 + i) * 2), Math.round(103 + i * 2.3), w, 1);
    }
    // fireflies over the grass
    for (let i = 0; i < 9; i++) {
      const x = Math.round((i * 59 + Math.sin(t * 0.7 + i) * 18 + BW) % BW), y = Math.round(138 + (i * 13) % 30 + Math.sin(t * 1.3 + i * 2) * 4);
      if (Math.sin(t * 2.4 + i * 1.9) > 0.1) { p(g, '#e8ff9a', x, y); g.fillStyle = 'rgba(200,255,120,0.3)'; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    }
  },
};

// ---------------------------------------------------------------- Factory (ground floor)
const MACHINES: [number, number][] = [[18, 66], [146, 72]];
/** Things standing on the factory floor (drawn over the high-detail floor). */
function factoryProps(g: G) {
  for (let x = -20; x <= 20; x++) for (let y = -4; y <= 4; y++) if ((x / 20) ** 2 + (y / 4) ** 2 < 1) p(g, (x + y) % 2 ? '#24401c' : '#2e5222', 176 + x, 162 + y); // green puddle
  crate(g, 2, 94, 26, 22); crate(g, 22, 102, 24, 20); crate(g, 6, 120, 22, 18);
  barrel(g, 232, 104); barrel(g, 216, 112);
}
const factoryBg: Scene = {
  background(g) {
    blocks(g, 0, 0, BW, 112, 14, 6, '#241a16', ['#4a362c', '#43302a', '#523c30', '#4e382e'], '#634a3c', '#33251f', 4);
    fadeTop(g, 0, 40);
    // tall broken windows (night outside)
    for (const wx of [30, 182]) {
      r(g, '#1a1412', wx - 4, 12, 48, 62);
      r(g, '#4a4a52', wx - 3, 13, 46, 1); r(g, '#2a2a30', wx - 3, 73, 46, 1);
      bands(g, ['#0b0f26', '#10153a', '#151c48'], 15, 71, wx, 40);
      for (let i = 0; i < 3; i++) r(g, '#2a2a30', wx + 10 * (i + 1) - 1, 15, 2, 56);
      r(g, '#2a2a30', wx, 41, 40, 2);
      r(g, '#2a3a68', wx + 2, 17, 7, 9); r(g, '#3a4c80', wx + 2, 17, 2, 4); // intact pane reflecting
      g.fillStyle = '#05060c'; g.beginPath(); g.moveTo(wx + 30, 44); g.lineTo(wx + 40, 44); g.lineTo(wx + 40, 70); g.lineTo(wx + 34, 58); g.lineTo(wx + 31, 63); g.fill(); // broken glass
    }
    moon(g, 214, 26, 5, '#e4e8f8', '#bcc4e4', '#1c2448');
    // concrete pillars
    for (const x of [0, 120, 244]) {
      r(g, '#4c4a50', x, 0, 12, 112); r(g, '#646268', x + 1, 0, 2, 112); r(g, '#38363c', x + 9, 0, 3, 112);
      for (let y = 16; y < 112; y += 30) r(g, '#38363c', x, y, 12, 1);
    }
    // pipes on the wall, with rust and a valve
    pipe(g, 0, 80, BW, 6);
    pipe(g, 104, 0, 6, 80, true);
    rust(g, 106, 52, 10); rust(g, 60, 86, 6);
    r(g, '#7a3a20', 103, 30, 8, 2); r(g, '#c04a2a', 104, 28, 6, 2);
    // machines along the wall (they're running...)
    for (const [mx, mw] of MACHINES) {
      r(g, '#1e2226', mx, 88, mw, 24);
      r(g, '#3a4048', mx + 1, 89, mw - 2, 22); r(g, '#4e5660', mx + 1, 89, mw - 2, 1); r(g, '#2a2e34', mx + 1, 110, mw - 2, 1);
      r(g, '#20262c', mx + 4, 92, 18, 10); r(g, '#304030', mx + 5, 93, 16, 8); // screen
      for (let k = 0; k < 4; k++) r(g, '#2a2e34', mx + 28, 92 + k * 4, mw - 40, 2); // vents
      g.fillStyle = '#c8ccd0'; g.beginPath(); g.arc(mx + mw - 8, 104, 4, 0, Math.PI * 2); g.fill(); // gauge
    }
    r(g, '#1a1412', 0, 110, BW, 2); // baseboard
  },
  anim(g, t) {
    // moonbeams coming in through the windows, with dust
    for (const wx of [30, 182]) {
      g.fillStyle = 'rgba(160,175,235,0.09)';
      g.beginPath(); g.moveTo(wx, 18); g.lineTo(wx + 40, 18); g.lineTo(wx + 72, 156); g.lineTo(wx + 24, 156); g.fill();
      for (let i = 0; i < 9; i++) {
        const k = (t * 0.06 + i * 0.11) % 1;
        p(g, 'rgba(220,228,255,0.8)', Math.round(wx + 8 + (i * 7) % 30 + k * 34), Math.round(22 + k * 126));
      }
    }
    // machine lights blinking, screens scrolling, gauge needles shaking
    for (const [mx, mw] of MACHINES) {
      for (let k = 0; k < 3; k++) if (Math.sin(t * (3 + k) + mx) > 0) r(g, ['#ff4a3a', '#ffd23a', '#4aff6a'][k], mx + mw - 18 + k * 4, 92, 2, 2);
      for (let k = 0; k < 3; k++) r(g, '#7fd06a', mx + 6, 94 + k * 2, 4 + Math.floor((t * 4 + k * 3 + mx) % 10), 1);
      const a = Math.sin(t * 6 + mx) * 0.8 - 1.6;
      g.strokeStyle = '#a02020'; g.beginPath(); g.moveTo(mx + mw - 8 + 0.5, 104.5); g.lineTo(mx + mw - 8 + 0.5 + Math.cos(a) * 3, 104.5 + Math.sin(a) * 3); g.stroke();
    }
    // puddle glow
    if (Math.sin(t * 2) > 0.3) { p(g, '#7fb03a', 170, 161); p(g, '#9adf3a', 182, 163); }
    g.fillStyle = `rgba(120,220,80,${(0.05 + 0.04 * Math.sin(t * 1.4)).toFixed(3)})`;
    g.beginPath(); g.ellipse(176, 162, 28, 8, 0, 0, Math.PI * 2); g.fill();
  },
};

// ---------------------------------------------------------------- Basement
/** Things lying on the basement floor (drawn over the high-detail floor). */
function basementProps(g: G) {
  crate(g, 4, 130, 22, 16);
  const R = rnd(5);
  for (let i = 0; i < 10; i++) { const x = 30 + Math.floor(R() * 200), y = 134 + Math.floor(R() * 38); r(g, '#2c2e32', x, y, 3, 2); p(g, '#3e4146', x, y); }
}
const basementBg: Scene = {
  background(g) {
    blocks(g, 0, 0, BW, 100, 20, 8, '#101114', ['#1e2024', '#1b1d21', '#212328', '#1c1e22'], '#2a2d33', '#141518', 12);
    const R = rnd(5);
    for (let i = 0; i < 9; i++) { // damp stains running down
      const x = Math.floor(R() * BW), h = 20 + Math.floor(R() * 50);
      for (let y = 0; y < h; y++) if ((x + y) % 2 === 0) p(g, 'rgba(60,90,40,0.35)', x + (y % 3 === 0 ? 1 : 0), 100 - h + y);
    }
    fadeTop(g, 0, 50);
    // reinforced metal door at the back
    r(g, '#0c0d10', 108, 40, 40, 60);
    r(g, '#3a3e44', 110, 42, 36, 58); r(g, '#4a5058', 110, 42, 36, 1); r(g, '#2a2e34', 127, 42, 2, 58);
    for (let y = 46; y < 100; y += 10) { p(g, '#6a7078', 113, y); p(g, '#6a7078', 142, y); } // rivets
    for (let x = 110; x < 146; x += 6) { r(g, '#c8a020', x, 92, 3, 6); r(g, '#1a1a1a', x + 3, 92, 3, 6); } // warning stripes
    // pipes
    for (const x of [18, 64, 186, 232]) pipe(g, x, 0, 8, 100, true);
    pipe(g, 0, 22, BW, 7);
    rust(g, 20, 40, 14); rust(g, 234, 60, 12); rust(g, 140, 28, 5);
    r(g, '#0a0b0d', 0, 100, BW, 6); // shadow at the foot of the wall
  },
  anim(g, t) {
    // flickering bulb hanging over the door
    const on = Math.sin(t * 9) > -0.7 || Math.sin(t * 1.3) > 0.2;
    r(g, '#1a1a1a', 127, 0, 1, 30);
    r(g, on ? '#ffe9a0' : '#5a5040', 125, 30, 4, 4);
    if (on) {
      g.fillStyle = 'rgba(255,230,150,0.07)';
      g.beginPath(); g.moveTo(124, 32); g.lineTo(131, 32); g.lineTo(170, 126); g.lineTo(86, 126); g.fill();
    }
    // sludge glow
    const v = 0.16 + 0.08 * Math.sin(t * 1.4);
    const gr = g.createLinearGradient(0, 70, 0, 124);
    gr.addColorStop(0, 'rgba(120,220,80,0)');
    gr.addColorStop(1, `rgba(120,220,80,${v.toFixed(3)})`);
    g.fillStyle = gr;
    g.fillRect(0, 70, BW, 54);
    // drops falling from the pipes
    for (const x of [21, 67, 189, 235]) {
      const k = (t * 0.9 + x * 0.01) % 1;
      p(g, '#9adf3a', x, 100 + Math.floor(k * 10));
      if (k > 0.92) { p(g, '#9adf3a', x - 1, 110); p(g, '#9adf3a', x + 1, 110); }
    }
  },
};

// ---------------------------------------------------------------- Bosses (purple aura)
const abyssBg: Scene = {
  background(g) {
    bands(g, ['#08030f', '#0d0518', '#130821', '#1a0b2b', '#220f36', '#2b1442', '#34194e', '#3d1e58'], 0, 112);
    moon(g, 192, 40, 22, '#d2b4f4', '#a27cd8', '#3a1e58');
    ridge(g, '#1a0c28', 92, 5, 112, 13);
    // the factory with its roof torn open
    const s = '#08040d';
    r(g, s, 0, 76, 150, 36);
    for (let i = 0; i < 4; i++) { g.fillStyle = s; g.beginPath(); g.moveTo(i * 16, 76); g.lineTo(8 + i * 16, 66); g.lineTo(16 + i * 16, 76); g.fill(); }
    g.fillStyle = s; g.beginPath(); g.moveTo(64, 76); g.lineTo(70, 64); g.lineTo(74, 72); g.lineTo(80, 60); g.lineTo(84, 74); g.lineTo(92, 68); g.lineTo(96, 76); g.fill(); // broken roof
    for (const [x, y, a] of [[100, 70, -0.5], [118, 66, 0.4], [136, 72, -0.2]] as const) { // twisted beams
      g.save(); g.translate(x, y); g.rotate(a); r(g, s, -1, -12, 3, 14); g.restore();
    }
    r(g, s, 26, 42, 8, 34); r(g, s, 25, 41, 10, 2); // chimney
    for (const [x, y] of [[12, 86], [30, 90], [48, 84], [120, 88]]) r(g, '#2a0f3a', x, y, 4, 3); // dark windows
    // ground with rubble
    bands(g, ['#1a0b28', '#150922', '#11071c', '#0d0516', '#090310'], 112, BH);
    const R = rnd(31);
    for (let i = 0; i < 260; i++) p(g, i % 2 ? '#22103a' : '#0a0412', Math.floor(R() * BW), 112 + Math.floor(R() * 64));
    for (let i = 0; i < 8; i++) { const x = Math.floor(R() * BW), y = 120 + Math.floor(R() * 50); r(g, '#2a1440', x, y, 5, 3); r(g, '#3a1e58', x, y, 4, 1); }
  },
  anim(g, t) {
    stars(g, t, 8, 70, '#a080d0', 40);
    // clouds drifting across the moon
    for (let i = 0; i < 4; i++) {
      const x = Math.round(((t * (3 + i) + i * 90) % (BW + 80)) - 60), y = 22 + i * 13;
      g.fillStyle = 'rgba(30,12,48,0.55)';
      g.fillRect(x, y, 50, 4); g.fillRect(x + 8, y - 2, 30, 2); g.fillRect(x + 4, y + 4, 40, 2);
    }
    // aura and rising particles
    for (let i = 0; i < 30; i++) {
      const k = (t * 0.12 + i * 0.034) % 1;
      g.fillStyle = `rgba(190,120,255,${((1 - k) * 0.7).toFixed(2)})`;
      g.fillRect(Math.round((i * 97) % BW + Math.sin(t + i) * 4), Math.round(BH - k * BH), i % 3 ? 1 : 2, i % 3 ? 1 : 2);
    }
    // lightning every now and then: a jagged bolt and a flash
    if (t % 6 < 0.18) {
      const R = rnd(Math.floor(t / 6) + 3);
      let x = 40 + Math.floor(R() * 170), y = 0;
      g.fillStyle = '#f0e0ff';
      while (y < 80) { const nx = x + Math.floor(R() * 7) - 3; for (let k = 0; k < 6; k++) g.fillRect(Math.round(x + (nx - x) * k / 6), y + k, 1, 1); x = nx; y += 6; }
      g.fillStyle = 'rgba(220,190,255,0.22)'; g.fillRect(0, 0, BW, BH);
    }
  },
};

// ---------------------------------------------------------------- high detail (2×)
/**
 * A battle background in high detail: the classic back part (sky, distant factory, walls...) drawn at 2×, and the
 * ground made of the same 32×32 tiles as the map (a little strip of map: `grid`, whose first row only gives the
 * tiles below their neighbors), starting at `y0`. `props` are things standing on that ground.
 */
export function detailed(id: string, back: Scene, grid: string[], style: Style, y0: number, props?: (g: G) => void, tint?: string): Scene {
  const rows = grid.map((r) => r.split(''));
  const nb = (x: number, y: number) => (y < 0 ? rows[0][0] : rows[y]?.[Math.max(0, Math.min(rows[0].length - 1, x))] ?? rows[rows.length - 1][0]);
  const layers = () => { setNeighbors(nb); return mapLayers(`battle:${id}`, rows, style); };
  return {
    flipped: back.flipped,
    background(g) {
      g.save(); g.scale(2, 2); back.background(g); g.restore();
      const L = layers();
      g.drawImage(L.ground, 0, 32, L.ground.width, L.ground.height - 32, 0, y0, L.ground.width, L.ground.height - 32);
      if (props) { g.save(); g.scale(2, 2); props(g); g.restore(); }
    },
    anim(g, t) {
      const L = layers();
      for (let ty = 1; ty < rows.length; ty++) for (let tx = 0; tx < rows[ty].length; tx++) animTile32(g, rows[ty][tx], tx * 32, y0 + (ty - 1) * 32, tx, ty, t, rows[ty][tx], style);
      if (style === 'outdoor') { // sewage spreading in the river
        for (let ty = 1; ty < rows.length; ty++) for (let tx = 0; tx < rows[ty].length; tx++) if (rows[ty][tx] === 'g') drawSludge32(g, tx * 32, y0 + (ty - 1) * 32, tx, ty, t);
      }
      const wind = windLayer(L, t);
      if (wind) g.drawImage(wind, 0, 32, wind.width, wind.height - 32, 0, y0 - 16, wind.width, wind.height - 32);
      // the map tiles are painted in daylight colors: same night/damp tint the map gets from its atmosphere
      if (tint) { g.fillStyle = tint; g.fillRect(0, y0 - 16, g.canvas.width, g.canvas.height - y0 + 16); }
      // the classic animations on top: stars, moon reflection, fireflies, moonbeams, machine lights...
      g.save(); g.scale(2, 2); back.anim?.(g, t); g.restore();
    },
  };
}
export const scaled = (back: Scene): Scene => ({
  flipped: back.flipped, // e.g. the stairs scene, seen by someone going down
  background(g) { g.save(); g.scale(2, 2); back.background(g); g.restore(); },
  anim(g, t) { g.save(); g.scale(2, 2); back.anim?.(g, t); g.restore(); },
});

export const BACKGROUNDS: Record<string, Scene> = {
  river: detailed('river', riverBg, ['................', '~~~~~~~~~~~~~~~~', '~~~~~~~~~~~~~~~~', '..,,,......,,...', '.,,,,,....,,,,,.', ',,,,,,,,,,,,,,,,'], 'outdoor', 200, undefined, 'rgba(8,12,40,0.5)'),
  factory: detailed('factory', factoryBg, ['wwwwwwwwwwwwwwww', 'ffffffffffffffff', 'fffdddffffffffdd', 'ffffffffffffffff', 'ffffffffffffffff'], 'indoor', 224, factoryProps),
  basement: detailed('basement', basementBg, ['wwwwwwwwwwwwwwww', 'gggggggggggggggg', 'ffffffffffffffff', 'ffffdddfffffffff', 'ffffffffffffffff', 'ffffffffffffffff'], 'basement', 212, basementProps, 'rgba(4,12,6,0.3)'),
  abyss: scaled(abyssBg),
};

// ---------------------------------------------------------------- Platforms under the monsters
export const PW = 96;
export const PH = 26;

interface PlatformLook { top: string[]; rim: string; side: string; speck: string[]; glow?: string }
const PLATFORM_LOOKS: Record<string, PlatformLook> = {
  river: { top: ['#2c5e30', '#28562c', '#234e28'], rim: '#3a7040', side: '#3a2c18', speck: ['#3a7040', '#1c4021', '#4a8048'] },
  factory: { top: ['#4a4852', '#45434c', '#403e47'], rim: '#5c5a64', side: '#2a2830', speck: ['#56545e', '#34323a', '#2a2830'] },
  basement: { top: ['#2e3034', '#2a2c30', '#26282c'], rim: '#3a3d42', side: '#17181b', speck: ['#3a3d42', '#1e2022', '#2e4a22'] },
  abyss: { top: ['#3a2450', '#342048', '#2e1c40'], rim: '#5a3a7a', side: '#1a0c28', speck: ['#4a2e68', '#22103a', '#7a4ab0'], glow: 'rgba(170,90,255,0.45)' },
};

function platform(look: PlatformLook): Scene {
  return {
    background(g) {
      const cx = PW / 2, rx = PW / 2 - 2, ry = 8, cy = 10;
      // shadow under the platform
      for (let y = -5; y <= 5; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / 5) ** 2 < 1 && (x + y) % 2 === 0) p(g, 'rgba(0,0,0,0.55)', cx + x, cy + 10 + y);
      // side (thickness)
      for (let x = -rx; x <= rx; x++) r(g, look.side, cx + x, cy + Math.round(ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))) - 1, 1, 4);
      // top face, banded from light (back) to dark (front), with a lit rim and specks
      const R = rnd(PW);
      for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const e = (x / rx) ** 2 + (y / ry) ** 2;
        if (e >= 1) continue;
        let c = look.top[Math.min(2, Math.floor(((y + ry) / (2 * ry)) * 3))];
        if (e > 0.82 && y < 0) c = look.rim;
        else if (R() > 0.86) c = look.speck[Math.floor(R() * look.speck.length)];
        p(g, c, cx + x, cy + y);
      }
      if (look.glow) for (let x = -rx; x <= rx; x += 2) p(g, look.glow, cx + x, cy + Math.round(ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))) + 3);
    },
  };
}

export const PLATFORMS: Record<string, Scene> = Object.fromEntries(Object.entries(PLATFORM_LOOKS).map(([k, v]) => [k, platform(v)]));
