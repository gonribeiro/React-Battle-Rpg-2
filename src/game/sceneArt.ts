// Pixel-art toolkit for the high-detail story scenes: a pixel buffer with blending, filled shapes whose color can
// depend on the position (for shading), ordered dithering between the colors of a ramp, value noise for textures,
// and outlines around figures (people are drawn as separate "parts" with ids, then outlined).

export type RGB = [number, number, number];
export type Paint = RGB | ((x: number, y: number) => RGB | null);

export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const ramp = (...cols: string[]) => cols.map(hex);

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

/** Color from a ramp (dark → light) for a value 0–1, dithered between the two nearest colors. */
export function shade(cols: RGB[], v: number, x: number, y: number): RGB {
  const f = Math.max(0, Math.min(0.999, v)) * (cols.length - 1);
  const i = Math.floor(f);
  return cols[Math.min(cols.length - 1, i + (f - i > bayer(x, y) ? 1 : 0))];
}

export function hash(x: number, y: number, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise (0–1) with cells of `size` pixels. */
export function noise(x: number, y: number, size: number, seed = 0) {
  const gx = x / size, gy = y / size;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export class Art {
  readonly d: Uint8ClampedArray;
  readonly ids: Uint8Array;
  /** Shift applied to everything drawn (to move a whole figure without changing its coordinates). */
  ox = 0;
  oy = 0;
  constructor(readonly w: number, readonly h: number) {
    this.d = new Uint8ClampedArray(w * h * 4);
    this.ids = new Uint8Array(w * h);
  }
  set(x: number, y: number, c: RGB, a = 1, id = 0) {
    x = Math.round(x + this.ox); y = Math.round(y + this.oy);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;
    const i = (y * this.w + x) * 4;
    if (a >= 1) { this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; }
    else {
      const da = this.d[i + 3] / 255, oa = a + da * (1 - a);
      for (let k = 0; k < 3; k++) this.d[i + k] = (c[k] * a + this.d[i + k] * da * (1 - a)) / oa;
      this.d[i + 3] = oa * 255;
    }
    if (id) this.ids[y * this.w + x] = id;
  }
  get(x: number, y: number): RGB {
    const i = (y * this.w + x) * 4;
    return [this.d[i], this.d[i + 1], this.d[i + 2]];
  }
  private paint(x: number, y: number, p: Paint, a: number, id: number) {
    const c = typeof p === 'function' ? p(x, y) : p;
    if (c) this.set(x, y, c, a, id);
  }
  /** Fills every pixel of a box for which `inside` is true. */
  region(x0: number, y0: number, x1: number, y1: number, inside: (x: number, y: number) => boolean, p: Paint, a = 1, id = 0) {
    for (let y = Math.max(-this.oy, Math.floor(y0)); y <= Math.min(this.h - 1 - this.oy, Math.ceil(y1)); y++)
      for (let x = Math.max(-this.ox, Math.floor(x0)); x <= Math.min(this.w - 1 - this.ox, Math.ceil(x1)); x++)
        if (inside(x + 0.5, y + 0.5)) this.paint(x, y, p, a, id);
  }
  rect(x: number, y: number, w: number, h: number, p: Paint, a = 1, id = 0) {
    this.region(x, y, x + w - 1, y + h - 1, () => true, p, a, id);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, p: Paint, a = 1, id = 0) {
    this.region(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, p, a, id);
  }
  poly(pts: [number, number][], p: Paint, a = 1, id = 0) {
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    this.region(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    }, p, a, id);
  }
  line(x0: number, y0: number, x1: number, y1: number, p: Paint, a = 1, id = 0) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
      this.paint(x, y, p, a, id);
    }
  }
  /** A curve through points (Catmull-Rom), `thick` pixels wide. */
  curve(pts: [number, number][], p: Paint, thick = 1, a = 1, id = 0) {
    const P = [pts[0], ...pts, pts[pts.length - 1]];
    for (let i = 1; i < P.length - 2; i++) {
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        const f = (j: 0 | 1) => 0.5 * (2 * P[i][j] + (-P[i - 1][j] + P[i + 1][j]) * t + (2 * P[i - 1][j] - 5 * P[i][j] + 4 * P[i + 1][j] - P[i + 2][j]) * t2 + (-P[i - 1][j] + 3 * P[i][j] - 3 * P[i + 1][j] + P[i + 2][j]) * t3);
        const x = f(0), y = f(1);
        for (let dy = 0; dy < thick; dy++) for (let dx = 0; dx < thick; dx++) this.paint(Math.round(x - (thick - 1) / 2 + dx), Math.round(y - (thick - 1) / 2 + dy), p, a, id);
      }
    }
  }
  /** Dark outline around every pixel painted with `id` (outside it, on whatever is behind). */
  outline(id: number, c: RGB) {
    const out: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.ids[y * this.w + x] === id) continue;
      const n = (X: number, Y: number) => X >= 0 && Y >= 0 && X < this.w && Y < this.h && this.ids[Y * this.w + X] === id;
      if (n(x + 1, y) || n(x - 1, y) || n(x, y + 1) || n(x, y - 1)) out.push(x, y);
    }
    for (let i = 0; i < out.length; i += 2) this.set(out[i], out[i + 1], c, 1, id + 100);
  }
  /** Copies the pixels to a canvas context (respects its transform, e.g. a flipped scene). */
  draw(g: CanvasRenderingContext2D) {
    const c = document.createElement('canvas');
    c.width = this.w;
    c.height = this.h;
    const cg = c.getContext('2d')!;
    const img = cg.createImageData(this.w, this.h);
    img.data.set(this.d);
    cg.putImageData(img, 0, 0);
    g.drawImage(c, 0, 0);
  }
}
