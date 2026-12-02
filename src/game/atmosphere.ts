// "Enhanced 16-bit" atmosphere for a map: colored light sources that really light up the dark (and glow),
// low mist, a color grade per place and a vignette. The pixel art stays the same; this is drawn on top.
// Maps without a `mood` keep the classic darkness (Overworld.tsx).

type G = CanvasRenderingContext2D;

/** A light in world pixels. `color` is "r,g,b". */
export interface Light {
  x: number; y: number; r: number; color: string; intensity: number;
  /** Beam instead of a round light (car headlights): direction in radians (0 = right, -π/2 = up) and half-width. */
  cone?: { dir: number; spread: number };
}

/** Restricts drawing to the light's beam, if it has one. */
function clipCone(g: G, l: Light) {
  if (!l.cone) return;
  g.beginPath();
  g.moveTo(l.x, l.y);
  g.arc(l.x, l.y, l.r, l.cone.dir - l.cone.spread, l.cone.dir + l.cone.spread);
  g.closePath();
  g.clip();
}

export interface Mood {
  /** Color ("r,g,b") and strength (0–1) of the darkness (may depend on progress, e.g. lamps switched on). */
  ambient: string;
  dark: number | (() => number);
  /** Light sources in world pixels (the player's own light is added by the overworld). */
  lights?: (t: number) => Light[];
  /** Bands of low mist (world y range, in pixels) drifting sideways. */
  mist?: { y0: number; y1: number; alpha: number; color: string }[];
  /** Whole-screen color grade, e.g. cold moonlight. */
  grade?: { color: string; alpha: number; mode: GlobalCompositeOperation };
  /** Darkening at the screen edges (0–1). */
  vignette?: number;
}

let scratchCanvas: HTMLCanvasElement | null = null;
function scratch(w: number, h: number) {
  scratchCanvas ??= document.createElement('canvas');
  if (scratchCanvas.width !== w) scratchCanvas.width = w;
  if (scratchCanvas.height !== h) scratchCanvas.height = h;
  return scratchCanvas;
}

/**
 * Pre-drawn radial light (a soft disc fading out), reused every frame as a stamp: much cheaper than building a
 * gradient for every light on every frame. `rgb` null = black (to cut holes in the darkness).
 */
const sprites = new Map<string, HTMLCanvasElement>();
function lightSprite(r: number, rgb: string | null, inner: number) {
  const R = Math.max(4, Math.round(r / 2) * 2);
  const key = `${R}|${rgb}|${inner}`;
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = R * 2;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(R, R, 0, R, R, R * inner);
  const col = rgb ?? '0,0,0';
  gr.addColorStop(0, `rgba(${col},1)`);
  if (!rgb) gr.addColorStop(0.5, `rgba(${col},0.7)`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, R * 2, R * 2);
  sprites.set(key, c);
  return c;
}

/** Soft noise texture used for the mist (made once). */
let mistTex: HTMLCanvasElement | null = null;
function mistTexture() {
  if (mistTex) return mistTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d')!;
  let s = 7;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 70; i++) {
    const x = rnd() * 256, y = 10 + rnd() * 44, r = 10 + rnd() * 26;
    for (const dx of [-256, 0, 256]) { // wraps horizontally, so it tiles without seams
      const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.22)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(x + dx - r, y - r, r * 2, r * 2);
    }
  }
  mistTex = c;
  return c;
}

/**
 * Draws the atmosphere over the already drawn scene `g`. `dg` is a scratch canvas of the same size for the
 * darkness. `cx`/`cy` is the camera (world pixels at the screen's top-left).
 */
export function drawMood(g: G, dg: G, mood: Mood, VW: number, VH: number, cx: number, cy: number, t: number, extra: Light[]) {
  const lights = [...(mood.lights?.(t) ?? []), ...extra].map((l) => ({ ...l, x: l.x - cx, y: l.y - cy }))
    .filter((l) => l.x > -l.r && l.y > -l.r && l.x < VW + l.r && l.y < VH + l.r);

  // 1. mist (under the darkness, so it only shows where there's some light); soft at the top and bottom
  if (mood.mist) {
    const tex = mistTexture();
    for (const [i, band] of mood.mist.entries()) {
      const y = Math.round(band.y0 - cy);
      const h = Math.round(band.y1 - band.y0);
      if (y > VH || y + h < 0) continue;
      const m = scratch(VW, h);
      const mg = m.getContext('2d')!;
      mg.globalCompositeOperation = 'source-over';
      mg.clearRect(0, 0, VW, h);
      for (const layer of [0, 1, 2]) {
        const off = ((t * (4 + layer * 3) * (layer % 2 ? -1 : 1) + i * 90 - cx * (0.85 + layer * 0.15)) % 256 + 256) % 256;
        for (let x = -off; x < VW; x += 256) mg.drawImage(tex, Math.round(x), Math.round(-h * 0.25 + layer * h * 0.2), 256, Math.round(h * 0.9));
      }
      mg.globalCompositeOperation = 'source-in'; // tint
      mg.fillStyle = band.color;
      mg.fillRect(0, 0, VW, h);
      mg.globalCompositeOperation = 'destination-in'; // fade in/out vertically
      const fade = mg.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(0.4, 'rgba(0,0,0,1)');
      fade.addColorStop(0.7, 'rgba(0,0,0,1)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = fade;
      mg.fillRect(0, 0, VW, h);
      g.save();
      g.globalAlpha = band.alpha;
      g.drawImage(m, 0, y);
      g.restore();
    }
  }

  // 2. darkness with holes where the lights are, and the vignette, in one low-resolution layer (drawn once, scaled up)
  dg.globalCompositeOperation = 'source-over';
  dg.clearRect(0, 0, VW, VH);
  dg.fillStyle = `rgba(${mood.ambient},${typeof mood.dark === 'function' ? mood.dark() : mood.dark})`;
  dg.fillRect(0, 0, VW, VH);
  dg.globalCompositeOperation = 'destination-out';
  for (const l of lights) stamp(dg, l, lightSprite(l.r, null, 1), Math.min(1, l.intensity));
  dg.globalCompositeOperation = 'source-over';
  if (mood.vignette) dg.drawImage(vignetteLayer(VW, VH, mood.vignette), 0, 0);
  g.drawImage(dg.canvas, 0, 0, VW, VH);

  // 3. colored glow of each light (additive: warm lamps, green sludge, fireflies...), also in one low-resolution layer
  if (lights.length) {
    const gc = glowLayer(VW, VH);
    const gg = gc.getContext('2d')!;
    gg.globalCompositeOperation = 'source-over';
    gg.clearRect(0, 0, VW, VH);
    gg.globalCompositeOperation = 'lighter';
    for (const l of lights) stamp(gg, l, lightSprite(l.r, l.color, 0.8), Math.min(1, 0.22 * l.intensity));
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.drawImage(gc, 0, 0, VW, VH);
    g.restore();
  }

  // 4. color grade
  if (mood.grade) {
    g.save();
    g.globalCompositeOperation = mood.grade.mode;
    g.globalAlpha = mood.grade.alpha;
    g.fillStyle = mood.grade.color;
    g.fillRect(0, 0, VW, VH);
    g.restore();
  }
}

/** Draws a light's stamp (clipped to its beam, if it has one). */
function stamp(g: G, l: Light, sp: HTMLCanvasElement, alpha: number) {
  g.globalAlpha = alpha;
  if (l.cone) { g.save(); clipCone(g, l); }
  g.drawImage(sp, l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  if (l.cone) g.restore();
  g.globalAlpha = 1;
}

let glowCanvas: HTMLCanvasElement | null = null;
function glowLayer(w: number, h: number) {
  glowCanvas ??= document.createElement('canvas');
  if (glowCanvas.width !== w) glowCanvas.width = w;
  if (glowCanvas.height !== h) glowCanvas.height = h;
  return glowCanvas;
}

/** Darkening at the screen edges, pre-drawn once per screen size and strength. */
let vignetteCache: { key: string; c: HTMLCanvasElement } | null = null;
function vignetteLayer(w: number, h: number, strength: number) {
  const key = `${w}x${h}|${strength}`;
  if (vignetteCache?.key === key) return vignetteCache.c;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  const r = Math.hypot(w, h) / 2;
  const gr = g.createRadialGradient(w / 2, h / 2, r * 0.45, w / 2, h / 2, r);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${strength})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, w, h);
  vignetteCache = { key, c };
  return c;
}

/** Gentle flicker for flames and lamps (0.85–1.05). */
export const flicker = (t: number, seed = 0) => 0.95 + Math.sin(t * 9 + seed) * 0.04 + Math.sin(t * 23 + seed * 3) * 0.03;
