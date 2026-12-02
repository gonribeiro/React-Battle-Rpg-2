import { useEffect, useRef } from 'react';
import { MAPS, posOf, type GameMap } from '../game/maps';
import { BLOCK, T, drawChar, drawObject, drawTile } from '../game/sprites';
import { setNeighbors, drawDust, drawFireflies, fireflyAt } from '../game/tiles16';
import { drawMood, flicker, type Light } from '../game/atmosphere';
import { animTile32, blitLayer, drawFireflies32, drawObject32, drawSludge32, hasObject32, hasTile32, mapLayers, warmStep, windLayer } from '../game/tiles32';

/** The overworld canvas has twice the resolution of the game pixels: 32×32 tiles use every pixel, the rest is drawn at 2×. */
const R = 2;
import { game, type Dir } from '../game/state';
import { d, motion, run } from '../game/director';
import { heldDir, held, isTop, pushHandler, type Btn } from '../game/input';
import { sfx } from '../game/audio';
import * as S from '../game/story';

// Size of the visible area in game pixels; changes with the screen shape
// (landscape: ~20×14 tiles; upright on a phone: ~12 tiles wide and taller).
let VW = 20 * T;
let VH = 14 * T;
const DX: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

function npcAt(m: GameMap, x: number, y: number) {
  return m.npcs?.find((n) => (!n.show || n.show()) && posOf(m, n.at)[0] === x && posOf(m, n.at)[1] === y);
}
function objAt(m: GameMap, x: number, y: number) {
  return m.objs?.find((o) => !o.walkable && (!o.show || o.show()) && posOf(m, o.at)[0] === x && posOf(m, o.at)[1] === y);
}

function passable(m: GameMap, x: number, y: number) {
  if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
  const t = m.grid[y][x];
  if (t === 'Q') { if (!m.gate?.()) return false; }
  else if (BLOCK.has(t)) return false;
  if (npcAt(m, x, y)) return false;
  if (objAt(m, x, y)) return false;
  return true;
}

export const npcFacing: Record<string, Dir> = {};

export default function Overworld({ onMenu, onPlace }: { onMenu: () => void; onPlace: (name: string) => void }) {
  const placeRef = useRef(onPlace);
  placeRef.current = onPlace;
  const ref = useRef<HTMLCanvasElement>(null);
  const menuRef = useRef(onMenu);
  menuRef.current = onMenu;

  useEffect(() => {
    const cv = ref.current!;
    cv.width = VW * R;
    cv.height = VH * R;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const dark = document.createElement('canvas');
    dark.width = VW;
    dark.height = VH;
    const dg = dark.getContext('2d')!;

    let hidden = 0; // height (in game pixels) covered by the floating controls
    const adjust = () => {
      const el = cv.parentElement;
      if (!el) return;
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      if (!cw || !ch) return;
      const tiles = cw >= ch ? 20 : 10; // tiles across the width (upright: closer, bigger characters)
      const scale = cw / (tiles * T);
      VW = Math.round(cw / scale);
      VH = Math.round(ch / scale);
      cv.width = VW * R;
      cv.height = VH * R;
      const touch = document.querySelector<HTMLElement>('.touch');
      hidden = touch && touch.offsetHeight < ch * 0.5 ? Math.round(touch.offsetHeight / scale) : 0;
      dark.width = VW;
      dark.height = VH;
      g.imageSmoothingEnabled = false;
    };
    adjust();
    const obs = new ResizeObserver(adjust);
    if (cv.parentElement) obs.observe(cv.parentElement);

    let raf = 0;
    let last = performance.now();
    let time = 0;
    let turnWait = 0;
    let sinceEnc = 0;
    let bumpCd = 0;
    let currentMap = '';
    const eyes = { visible: false, timer: 0.8, since: 0 };

    const facing = (): [number, number] => {
      const [dx, dy] = DX[game.s.dir];
      return [game.s.x + dx, game.s.y + dy];
    };

    function interact() {
      const m = MAPS[game.s.map];
      let [fx, fy] = facing();
      if (m.grid[fy]?.[fx] === 'k') { // talk over the counter
        const [dx, dy] = DX[game.s.dir];
        fx += dx; fy += dy;
      }
      const n = npcAt(m, fx, fy);
      if (n) {
        npcFacing[`${m.id}.${n.id}`] = OPP[game.s.dir];
        sfx('blip');
        void run(n.talk);
        return;
      }
      const [ox, oy] = facing();
      const o = objAt(m, ox, oy);
      if (o?.act) { sfx('blip'); void run(o.act); }
    }

    const handler = (b: Btn) => {
      if (game.busy || motion.moving) return;
      if (b === 'a') interact();
      else if (b === 'start') menuRef.current();
    };
    const pop = pushHandler(handler);

    function arrive() {
      const m = MAPS[game.s.map];
      const { x, y } = game.s;
      const w = m.warps?.find((w) => w.at[0] === x && w.at[1] === y);
      if (w) {
        const fromX = motion.fromX;
        const fromY = motion.fromY;
        if (w.run) {
          void run(async () => {
            const ok = await w.run!();
            if (!ok && game.s.map === m.id) { game.s.x = fromX; game.s.y = fromY; }
          });
        } else {
          void run(() => d.travel(w.to!, w.spawn!, w.dir));
        }
        return;
      }
      const tr = m.trigs?.find((t) => x >= t.area[0] && x < t.area[0] + t.area[2] && y >= t.area[1] && y < t.area[1] + t.area[3] && (!t.when || t.when()));
      if (tr) { void run(tr.run); return; }
      const tile = m.grid[y][x];
      if (m.enc && m.enc.tiles.includes(tile) && game.s.party.length && !game.flag('chase')) {
        sinceEnc++;
        if (sinceEnc > 4 && Math.random() < 0.1) {
          sinceEnc = 0;
          const table = m.enc.table();
          const tot = table.reduce((a, e) => a + e.w, 0);
          let r = Math.random() * tot;
          const e = table.find((e) => (r -= e.w) < 0) ?? table[0];
          const lv = e.min + Math.floor(Math.random() * (e.max - e.min + 1));
          void run(() => S.randomEncounter(e.sp, lv));
        }
      }
    }

    function update(dt: number) {
      const s = game.s;
      const m = MAPS[s.map];
      if (bumpCd > 0) bumpCd -= dt;
      if (motion.moving) {
        const speed = held.b ? 8.5 : 4.6;
        motion.t += dt * speed;
        if (motion.t >= 1) {
          motion.moving = false;
          motion.t = 0;
          arrive();
        }
        return;
      }
      if (game.busy || !isTop(handler)) return;
      const dir = heldDir();
      if (!dir) { turnWait = 0; return; }
      if (dir !== s.dir) { s.dir = dir; turnWait = 0.08; return; }
      if (turnWait > 0) { turnWait -= dt; return; }
      const [dx, dy] = DX[dir];
      const nx = s.x + dx;
      const ny = s.y + dy;
      if (passable(m, nx, ny)) {
        motion.fromX = s.x;
        motion.fromY = s.y;
        s.x = nx;
        s.y = ny;
        motion.moving = true;
        motion.t = 0;
        motion.step++;
      } else if (bumpCd <= 0) {
        sfx('bump');
        bumpCd = 0.3;
      }
    }

    function render() {
      const s = game.s;
      const m = MAPS[s.map];
      if (currentMap !== m.id) { // entering a new area
        currentMap = m.id;
        placeRef.current(m.name);
        if (m.hd) { setNeighbors((x, y) => m.grid[y]?.[x] ?? ''); mapLayers(m.id, m.grid, m.hd); }
      }
      const k = motion.moving ? motion.t : 1;
      const px = (motion.moving ? motion.fromX + (s.x - motion.fromX) * k : s.x) * T;
      const py = (motion.moving ? motion.fromY + (s.y - motion.fromY) * k : s.y) * T;
      const mw = m.w * T;
      const mh = m.h * T;
      const camX = mw > VW ? Math.max(0, Math.min(mw - VW, px + 8 - VW / 2)) : -(VW - mw) / 2;
      // with the controls floating over the bottom (phone upright), center within the free area
      const free = VH - hidden;
      const camY = mh > free ? Math.max(0, Math.min(mh - free, py + 8 - free / 2)) : -(free - mh) / 2;
      const cx = Math.round(camX);
      const cy = Math.round(camY);

      g.setTransform(R, 0, 0, R, 0, 0); // everything below is in game pixels, except the 32×32 tiles
      g.fillStyle = '#050408';
      g.fillRect(0, 0, VW, VH);
      const x0 = Math.max(0, Math.floor(cx / T));
      const y0 = Math.max(0, Math.floor(cy / T));
      const x1 = Math.min(m.w - 1, Math.floor((cx + VW) / T));
      const y1 = Math.min(m.h - 1, Math.floor((cy + VH) / T));
      setNeighbors((x, y) => m.grid[y]?.[x] ?? '');
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          let t = m.grid[ty][tx];
          if (t === 'Q' && m.gate?.()) t = 'O';
          if (m.dynamicTile) t = m.dynamicTile(tx, ty, t);
          if (!m.hd || !hasTile32(m.grid[ty][tx], m.hd)) drawTile(g, t, tx * T - cx, ty * T - cy, tx, ty, time, m.base); // classic tiles
        }
      }
      if (m.hd) {
        // high-detail map: pre-drawn ground, then the small animations, the tall grass in the wind,
        // the sewage in the river and the tree canopies (they overflow into the tiles above and beside)
        const L = mapLayers(m.id, m.grid, m.hd);
        g.setTransform(1, 0, 0, 1, 0, 0);
        const SW = VW * R, SH = VH * R;
        blitLayer(g, L.ground, -cx * R, -cy * R, SW, SH);
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
          const ch = m.grid[ty][tx];
          animTile32(g, ch, (tx * T - cx) * R, (ty * T - cy) * R, tx, ty, time, m.dynamicTile ? m.dynamicTile(tx, ty, ch) : ch, m.hd);
        }
        const wind = windLayer(L, time);
        if (wind) blitLayer(g, wind, -cx * R, -cy * R - 16, SW, SH);
        for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
          if (m.hd === 'outdoor' && m.grid[ty][tx] === 'g') drawSludge32(g, (tx * T - cx) * R, (ty * T - cy) * R, tx, ty, time); // sewage in the river
        }
        if (L.canopy) blitLayer(g, L.canopy, -cx * R - 8, -cy * R - 32, SW, SH);
        g.setTransform(R, 0, 0, R, 0, 0);
      }

      const ents: { y: number; draw: () => void }[] = [];
      m.objs?.forEach((o) => {
        if (o.show && !o.show()) return;
        if (o.kind === 'hidden' || o.kind === 'eyes') return; // eyes are drawn above the darkness
        const [ox, oy] = posOf(m, o.at);
        ents.push({
          y: oy * T,
          draw: () => {
            if (hasObject32(o.kind)) {
              g.setTransform(1, 0, 0, 1, 0, 0);
              drawObject32(g, o.kind, (ox * T - cx) * R, (oy * T - cy) * R, time, { active: o.active?.(), tx: ox, ty: oy, id: o.id, item: o.item });
              g.setTransform(R, 0, 0, R, 0, 0);
            } else if (o.kind === 'terminal') drawTile(g, 'X', ox * T - cx, oy * T - cy, ox, oy, time, m.base);
            else drawObject(g, o.kind, ox * T - cx, oy * T - cy, time, { color: o.color, active: o.active?.(), tx: ox, ty: oy });
          },
        });
      });
      m.npcs?.forEach((n, i) => {
        if (n.show && !n.show()) return;
        const [nx, ny] = posOf(m, n.at);
        const dir = npcFacing[`${m.id}.${n.id}`] ?? n.dir ?? 'down';
        const frame = [0, 1, 0, 2][Math.floor(time * 2.2 + i * 1.3) % 4];
        const bob = m.mood && Math.sin(time * 2.2 + i * 1.7) > 0.4 ? 1 : 0; // breathing
        ents.push({ y: ny * T, draw: () => drawChar(g, n.look, dir, frame, nx * T - cx, ny * T - cy, bob) });
      });
      const pframe = motion.moving ? (motion.t < 0.5 ? (motion.step % 2 ? 1 : 2) : 0) : 0;
      // idle breathing (enhanced maps): the body rises a pixel now and then
      const pbob = m.mood && !motion.moving && Math.sin(time * 2.4) > 0.5 ? 1 : 0;
      ents.push({ y: py + 0.5, draw: () => drawChar(g, 'adriana', s.dir, pframe, px - cx, py - cy, pbob) });
      ents.sort((a, b) => a.y - b.y).forEach((e) => e.draw());

      if (m.dust) drawDust(g, m.dust, cx, cy, m.w * T, m.h * T, time); // below the darkness
      const darkness = typeof m.dark === 'function' ? m.dark() : m.dark;
      if (m.mood) {
        // enhanced atmosphere: Adriana's own light only where she carries the flashlight (maps with `lightRadius`),
        // and stairs/doors glowing so the player knows where to go
        const own: Light[] = m.lightRadius && (m.ownLight?.() ?? true) ? [{ x: px + 8, y: py + 8, r: m.lightRadius() * flicker(time), color: '255,236,205', intensity: 1 }] : [];
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            const c = m.grid[ty][tx];
            if (c === 'S') own.push({ x: tx * T + 8, y: ty * T + 8, r: 28 + Math.sin(time * 2.5) * 3, color: '190,200,255', intensity: 0.8 });
            if (c === 'D') own.push({ x: tx * T + 8, y: ty * T + 12, r: 30, color: '200,210,255', intensity: 0.7 });
          }
        }
        drawMood(g, dg, m.mood, VW, VH, cx, cy, time, own);
      } else if (darkness) {
        dg.globalCompositeOperation = 'source-over';
        dg.clearRect(0, 0, VW, VH);
        dg.fillStyle = `rgba(6,4,18,${darkness})`;
        dg.fillRect(0, 0, VW, VH);
        dg.globalCompositeOperation = 'destination-out';
        const lx = px - cx + 8;
        const ly = py - cy + 8;
        const r = (m.lightRadius?.() ?? 62) + Math.sin(time * 7) * 1.5 + Math.sin(time * 2.3) * 2;
        const grad = dg.createRadialGradient(lx, ly, 4, lx, ly, r);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.85)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        dg.fillStyle = grad;
        dg.beginPath();
        dg.arc(lx, ly, r, 0, Math.PI * 2);
        dg.fill();
        // Stairs and doors glow a little in the dark, so the player knows where to go.
        for (let ty = y0; ty <= y1; ty++) {
          for (let tx = x0; tx <= x1; tx++) {
            const c = m.grid[ty][tx];
            if (c !== 'S' && c !== 'D') continue;
            const gx = tx * T - cx + 8;
            const gy = ty * T - cy + 8;
            const gr = c === 'S' ? 26 + Math.sin(time * 2.5) * 3 : 18;
            const gl = dg.createRadialGradient(gx, gy, 2, gx, gy, gr);
            gl.addColorStop(0, 'rgba(0,0,0,0.9)');
            gl.addColorStop(1, 'rgba(0,0,0,0)');
            dg.fillStyle = gl;
            dg.beginPath();
            dg.arc(gx, gy, gr, 0, Math.PI * 2);
            dg.fill();
          }
        }
        g.drawImage(dark, 0, 0);
      }

      if (m.fireflies && m.hd) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        drawFireflies32(g, Array.from({ length: m.fireflies }, (_, i) => {
          const ff = fireflyAt(i, m.w * T, m.h * T, time);
          return { x: (ff.x - cx) * R, y: (ff.y - cy) * R, glow: ff.glow };
        }));
        g.setTransform(R, 0, 0, R, 0, 0);
      } else if (m.fireflies) drawFireflies(g, m.fireflies, cx, cy, m.w * T, m.h * T, time);

      // Chase: giant eyes appear in the middle of the screen at unpredictable moments, blocking the view
      if (game.flag('chase') && m.id === 'basement') {
        eyes.timer -= 1 / 60;
        if (eyes.timer <= 0) {
          eyes.visible = !eyes.visible;
          eyes.timer = eyes.visible ? 0.6 + Math.random() * 0.5 : 1.1 + Math.random() * 1.8;
          eyes.since = time;
          if (eyes.visible) { d.shake(); sfx('growl'); }
        }
        if (eyes.visible) drawGiantEyes(g, VW, VH, time - eyes.since, time);
      } else eyes.visible = false;

      // eyes in the dark: drawn after the darkness so they glow
      m.objs?.forEach((o) => {
        if (o.kind !== 'eyes' || (o.show && !o.show())) return;
        const [ox, oy] = posOf(m, o.at);
        g.setTransform(1, 0, 0, 1, 0, 0);
        drawObject32(g, 'eyes', (ox * T - cx) * R, (oy * T - cy) * R, time);
        g.setTransform(R, 0, 0, R, 0, 0);
      });

    }

    function frame(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt;
      update(dt);
      render();
      warmStep(); // prepares the remaining high-detail frames a little at a time
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); pop(); obs.disconnect(); };
  }, []);

  return <canvas ref={ref} className="overworld" />;
}

/** Pair of huge eyes (slit pupils) in the middle of the screen, with a red tint around them. */
function drawGiantEyes(g: CanvasRenderingContext2D, VW: number, VH: number, age: number, t: number) {
  const appear = Math.min(1, age / 0.12); // opens quickly
  const cx = VW / 2 + Math.sin(t * 37) * 1.5; // slight shake
  const cy = VH * 0.42;
  g.fillStyle = `rgba(120,0,0,${0.28 * appear})`;
  g.fillRect(0, 0, VW, VH);
  const w = Math.max(40, VW * 0.17);
  const h = w * 0.42 * appear;
  const gap = w * 0.95;
  for (const sideSign of [-1, 1]) {
    const ex = cx + sideSign * gap * 0.6;
    const halo = g.createRadialGradient(ex, cy, h * 0.2, ex, cy, w * 1.1);
    halo.addColorStop(0, 'rgba(255,40,30,0.55)');
    halo.addColorStop(1, 'rgba(255,40,30,0)');
    g.fillStyle = halo;
    g.fillRect(ex - w * 1.2, cy - w * 1.2, w * 2.4, w * 2.4);
    g.fillStyle = '#ff2a1e';
    g.beginPath(); g.ellipse(ex, cy, w / 2, Math.max(1, h / 2), sideSign * -0.18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd040';
    g.beginPath(); g.ellipse(ex, cy, w / 2 * 0.55, Math.max(1, h / 2 * 0.75), sideSign * -0.18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#100000';
    g.beginPath(); g.ellipse(ex, cy, w * 0.05, Math.max(1, h / 2 * 0.95), 0, 0, Math.PI * 2); g.fill(); // slit pupil
  }
}
