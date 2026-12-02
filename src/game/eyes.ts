// The huge eyes that stare at Adriana during the basement chase, in pixel art (same look as the high-detail maps):
// heavy angry lid, red veined eye, glowing amber iris with a slit pupil, and a dithered red glow around it.

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const SCLERA = ['#5a0408', '#8a0a0c', '#b81416', '#e2261c', '#ff4a2a'].map(hex);
const IRIS = ['#c85a08', '#ec8a10', '#ffb422', '#ffd640', '#fff08a'].map(hex);
const OUTLINE = hex('#140104');
const LID = hex('#3e0406');
const RING = hex('#7a2a02');
const PUPIL = hex('#0a0000');
const PUPIL_EDGE = hex('#3a0a02');
const VEIN = hex('#62060a');
const SHINE = hex('#fff6dc');
const GLOW = hex('#ff2a1e');

/** Picks a color from a ramp with ordered dithering, so the shading looks like pixel art (no smooth gradients). */
function ramp(cols: RGB[], v: number, x: number, y: number): RGB {
  const f = Math.max(0, Math.min(0.999, v)) * (cols.length - 1);
  const i = Math.floor(f);
  return cols[Math.min(cols.length - 1, i + (f - i > dither(x, y) ? 1 : 0))];
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * One eye (the right one: its inner corner points left), `width` pixels wide, opened `open` (0–1). Each pixel
 * is one world pixel. Returns the canvas and where the eye's center is inside it.
 */
export function eyeSprite(width: number, open: number) {
  const W = Math.max(24, Math.round(width / 2) * 2);
  const step = Math.round(Math.max(0, Math.min(1, open)) * 8) / 8; // a few opening steps, each drawn once
  const key = `${W}|${step}`;
  const pad = Math.round(W * 0.55);
  const H = Math.round(W * 0.46);
  const cw = W + pad * 2, ch = H + pad * 2;
  const cx = cw / 2, cy = ch / 2;
  let c = cache.get(key);
  if (c) return { c, cx, cy };
  c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d')!;
  const img = g.createImageData(cw, ch);
  const d = img.data;
  const put = (x: number, y: number, [r, gg, b]: RGB, a = 255) => {
    const i = (y * cw + x) * 4;
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = a;
  };
  const hw = W / 2, hh = H / 2;
  // lids, in units of half the eye height: the top lid hangs low on the inner side (an angry look)
  const top = (u: number) => -step * Math.pow(1 - u * u, 0.55) + 0.5 * step * Math.max(0, -u) * Math.pow(1 - u * u, 0.35);
  const bottom = (u: number) => step * 0.78 * Math.pow(1 - u * u, 0.75);
  const inside = (x: number, y: number) => {
    const u = (x + 0.5 - cx) / hw, v = (y + 0.5 - cy) / hh;
    return Math.abs(u) < 1 && v > top(u) && v < bottom(u);
  };
  const ir = hh * 0.92 * Math.max(0.6, step); // iris radius in pixels
  const icx = cx - hw * 0.04, icy = cy + hh * 0.02;
  // veins: a few crooked lines from the corners toward the iris
  const veins = new Set<number>();
  if (step > 0.3) {
    let s = 11;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let k = 0; k < 7; k++) {
      const fromRight = k % 3 !== 0;
      let x = fromRight ? cx + hw * (0.95 - rnd() * 0.1) : cx - hw * (0.92 - rnd() * 0.1);
      let y = cy + (rnd() - 0.4) * hh * 0.9;
      const len = W * (0.12 + rnd() * 0.14);
      for (let n = 0; n < len; n++) {
        veins.add(Math.round(y) * cw + Math.round(x));
        x += fromRight ? -1 : 1;
        y += (rnd() - 0.5) * 1.4;
        if (rnd() < 0.15) { // small branch
          veins.add(Math.round(y + (rnd() < 0.5 ? -1 : 1)) * cw + Math.round(x));
        }
      }
    }
  }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const u = (x + 0.5 - cx) / hw, v = (y + 0.5 - cy) / hh;
    if (step > 0 && inside(x, y)) {
      const depthTop = (v - top(u)) * hh; // pixels below the upper lid
      const depthBottom = (bottom(u) - v) * hh;
      if (depthTop < 1.6) { put(x, y, LID); continue; } // heavy lid line
      const dx = x + 0.5 - icx, dy = y + 0.5 - icy;
      const di = Math.hypot(dx, dy);
      if (di < ir) {
        const pw = Math.max(0.6, (1.9 - step * 0.6) * (1 - (dy / ir) ** 2) ** 0.7); // slit pupil, thinner when wide open
        if (Math.abs(dx) < pw) { put(x, y, PUPIL); continue; }
        if (Math.abs(dx) < pw + 1) { put(x, y, PUPIL_EDGE); continue; }
        if (di > ir - 1.3) { put(x, y, RING); continue; }
        const ang = Math.atan2(dy, dx);
        const streak = Math.sin(ang * 11 + di * 0.4) * 0.08;
        const shade = 0.95 - (di / ir) * 0.55 + streak - Math.max(0, 6 - depthTop) * 0.07 + (dy > 0 ? 0.05 : 0);
        put(x, y, ramp(IRIS, shade, x, y));
        continue;
      }
      if (veins.has(y * cw + x)) { put(x, y, VEIN); continue; }
      const edge = Math.min(depthTop, depthBottom, (1 - Math.abs(u)) * hw); // distance to the eye's edge
      const near = Math.max(0, 1 - (di - ir) / (W * 0.3)); // brighter next to the iris
      const shade = 0.15 + Math.min(1, edge / (hh * 0.6)) * 0.45 + near * 0.35 - Math.max(0, 4 - depthTop) * 0.08;
      put(x, y, ramp(SCLERA, shade, x, y));
      continue;
    }
    // outline around the eye (thicker on the lid side)
    if (step > 0 && (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1) || inside(x, y + 2))) { put(x, y, OUTLINE); continue; }
    // dithered red glow around the eye
    const r = Math.hypot(u, v * hh / hw * 2.6); // rounder than the eye, and inside the canvas
    const a = step * 0.6 * (1 - (r - 0.85) / 1.05);
    if (a > 0) {
      const level = Math.floor(a * 4 + dither(x, y)) / 4; // a few alpha steps, dithered
      if (level > 0) put(x, y, GLOW, Math.round(Math.min(1, level) * 150));
    }
  }
  // glint on the iris (makes it look wet and alive)
  if (step > 0.4) {
    const gx = Math.round(icx - ir * 0.42), gy = Math.round(icy - ir * 0.45);
    for (const [x, y] of [[gx, gy], [gx + 1, gy], [gx, gy + 1], [gx + 1, gy + 1], [gx + 2, gy - 1]]) if (inside(x, y)) put(x, y, SHINE);
    const sx = Math.round(icx + ir * 0.38), sy = Math.round(icy + ir * 0.4);
    if (inside(sx, sy)) put(sx, sy, IRIS[4]);
  }
  g.putImageData(img, 0, 0);
  cache.set(key, c);
  return { c, cx, cy };
}
