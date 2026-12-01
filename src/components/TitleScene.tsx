import { useEffect, useRef } from 'react';

// Night scene in pixel art for the title screen: full moon over a lake,
// dead tree, fence posts and everything reflected in the water.
const W = 320;
const H = 224;
const HY = 126; // horizon line (where the water begins)
const MOON = { x: 236, y: 74, r: 62 };

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Sky, moon, hills and tree (everything above the water). Drawn only once. */
function paintBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  // Sky in bands ("pixelated" gradient)
  const bands = ['#07081a', '#0a0c20', '#0d1026', '#11142c', '#161a33', '#1c203b', '#232843', '#2b304c', '#343954'];
  const heightPx = Math.ceil(HY / bands.length);
  bands.forEach((color, i) => { g.fillStyle = color; g.fillRect(0, i * heightPx, W, heightPx); });
  // dithering between the bands, like in old games
  for (let i = 1; i < bands.length; i++) {
    g.fillStyle = bands[i];
    for (let x = (i % 2); x < W; x += 2) g.fillRect(x, i * heightPx - 1, 1, 1);
  }

  // Glow around the moon
  const halo = g.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.9, MOON.x, MOON.y, MOON.r * 1.7);
  halo.addColorStop(0, 'rgba(170,180,230,0.28)');
  halo.addColorStop(1, 'rgba(170,180,230,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, HY);

  // Moon, pixel by pixel
  const img = g.getImageData(0, 0, W, H);
  const R = rnd(7);
  const craters: { x: number; y: number; r: number; sea: boolean }[] = [];
  for (let i = 0; i < 9; i++) craters.push({ x: (R() - 0.5) * 1.3, y: (R() - 0.5) * 1.3, r: 0.12 + R() * 0.22, sea: true });
  for (let i = 0; i < 18; i++) craters.push({ x: (R() - 0.5) * 1.8, y: (R() - 0.5) * 1.8, r: 0.03 + R() * 0.06, sea: false });
  for (let py = MOON.y - MOON.r; py <= MOON.y + MOON.r; py++) {
    for (let px = MOON.x - MOON.r; px <= MOON.x + MOON.r; px++) {
      const nx = (px - MOON.x) / MOON.r;
      const ny = (py - MOON.y) / MOON.r;
      const d = Math.hypot(nx, ny);
      if (d > 1 || px < 0 || px >= W || py < 0 || py >= H) continue;
      let color = [214, 219, 242];
      for (const k of craters) {
        const dk = Math.hypot(nx - k.x, ny - k.y) / k.r;
        if (dk < 1) {
          if (k.sea) {
            // "maria" (lunar seas): large dark patches with a dithered edge
            if (dk < 0.85 || (px + py) % 2 === 0) color = [182, 189, 222];
          } else if (dk > 0.7 && nx - k.x < 0 && ny - k.y < 0) {
            color = [230, 233, 250]; // lit edge only at the top/left
          } else if (dk <= 0.7) {
            color = [168, 175, 210];
          }
        }
      }
      // darkens the edge (limb) with dithering
      if (d > 0.9 && (px + py) % 2 === 0) color = color.map((v) => v - 30);
      if (d > 0.97) color = color.map((v) => v - 24);
      const o = (py * W + px) * 4;
      img.data[o] = color[0];
      img.data[o + 1] = color[1];
      img.data[o + 2] = color[2];
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // Distant hills (hide the base of the moon)
  g.fillStyle = '#0c0d18';
  g.beginPath();
  g.moveTo(0, HY);
  const ridge = [[0, 123], [40, 122], [90, 121], [130, 120], [150, 116], [175, 112], [200, 110], [230, 111], [260, 114], [290, 117], [320, 119]];
  ridge.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(W, HY);
  g.closePath();
  g.fill();
  g.fillStyle = '#121424';
  g.fillRect(0, HY - 2, W, 2);

  // Left bank with brush
  g.fillStyle = '#06070d';
  g.fillRect(0, HY - 4, 118, 6);
  const Rg = rnd(3);
  for (let x = 0; x < 118; x += 2) {
    const h = 2 + Math.floor(Rg() * 6);
    g.fillRect(x, HY - 4 - h, 1, h);
  }

  // Dead tree (recursive branches)
  g.strokeStyle = '#05050a';
  g.lineCap = 'square';
  const Rt = rnd(42);
  const branch = (x: number, y: number, ang: number, len: number, spacing: number, n: number) => {
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;
    g.lineWidth = spacing;
    g.beginPath();
    g.moveTo(Math.round(x), Math.round(y));
    g.lineTo(Math.round(x2), Math.round(y2));
    g.stroke();
    if (n <= 0 || len < 3) return;
    const childCount = 2 + (Rt() > 0.6 ? 1 : 0);
    for (let i = 0; i < childCount; i++) {
      branch(x2, y2, ang + (Rt() - 0.5) * 1.1, len * (0.62 + Rt() * 0.15), Math.max(1, spacing * 0.65), n - 1);
    }
  };
  branch(62, HY - 4, -Math.PI / 2, 30, 4, 6);
  branch(30, HY - 4, -Math.PI / 2 - 0.1, 18, 2, 5);

  return c;
}

export default function TitleScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current!;
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    const background = paintBackground();

    const Rs = rnd(99);
    const stars = Array.from({ length: 70 }, () => ({ x: Math.floor(Rs() * W), y: Math.floor(Rs() * (HY - 12)), f: Rs() * 6, b: Rs() > 0.85 }))
      .filter((s) => Math.hypot(s.x - MOON.x, s.y - MOON.y) > MOON.r + 10);

    let raf = 0;
    let lastDraw = 0;
    const drawFrame = (nowMs: number) => {
      raf = requestAnimationFrame(drawFrame);
      if (nowMs - lastDraw < 66) return; // ~15 frames per second, very "retro"
      lastDraw = nowMs;
      const t = nowMs / 1000;

      g.drawImage(background, 0, 0, W, HY, 0, 0, W, HY);

      // Twinkling stars
      for (const s of stars) {
        const v = Math.sin(t * 1.7 + s.f);
        if (v < -0.6) continue;
        g.fillStyle = v > 0.7 ? '#ffffff' : '#9aa2d0';
        g.fillRect(s.x, s.y, 1, 1);
        if (s.b && v > 0.5) {
          g.fillStyle = 'rgba(200,210,255,0.6)';
          g.fillRect(s.x - 1, s.y, 1, 1); g.fillRect(s.x + 1, s.y, 1, 1);
          g.fillRect(s.x, s.y - 1, 1, 1); g.fillRect(s.x, s.y + 1, 1, 1);
        }
      }

      // Water: mirrored reflection, line by line, with ripples
      g.fillStyle = '#05070f';
      g.fillRect(0, HY, W, H - HY);
      for (let r = 0; r < H - HY; r++) {
        const sy = HY - 1 - Math.floor(r * 0.92);
        if (sy < 0) break;
        const dx = Math.round(Math.sin(r * 0.45 + t * 2.2) * (0.6 + r * 0.035));
        g.drawImage(background, 0, sy, W, 1, dx, HY + r, W, 1);
      }
      // darkens and blues the reflection, deeper at the bottom
      const water = g.createLinearGradient(0, HY, 0, H);
      water.addColorStop(0, 'rgba(8,14,40,0.35)');
      water.addColorStop(1, 'rgba(3,5,14,0.8)');
      g.fillStyle = water;
      g.fillRect(0, HY, W, H - HY);
      // sparkles on the water under the moon
      for (let i = 0; i < 14; i++) {
        const y = HY + 6 + i * 6;
        const x = MOON.x - 30 + ((i * 37 + Math.floor(t * 8) * 13) % 60);
        g.fillStyle = 'rgba(220,226,255,0.55)';
        g.fillRect(x, y, 3 + (i % 3), 1);
      }

      // Fence posts in the water, with ropes
      const posts: [number, number, number][] = [[96, 150, 40], [128, 158, 46], [150, 176, 48], [176, 190, 40]];
      g.fillStyle = '#04050b';
      posts.forEach(([x, y, h]) => {
        g.fillRect(x, y - h, 3, h);
        g.fillStyle = 'rgba(10,14,32,0.7)'; // post reflection
        g.fillRect(x + Math.round(Math.sin(t * 2 + x) * 1), y, 3, Math.floor(h * 0.6));
        g.fillStyle = '#04050b';
      });
      g.strokeStyle = '#04050b';
      g.lineWidth = 1;
      for (let i = 0; i < posts.length - 1; i++) {
        const [x1, y1, h1] = posts[i];
        const [x2, y2, h2] = posts[i + 1];
        for (const k of [0.25, 0.55]) {
          const ay = y1 - h1 * (1 - k);
          const by = y2 - h2 * (1 - k);
          g.beginPath();
          g.moveTo(x1 + 2, ay);
          g.quadraticCurveTo((x1 + x2) / 2, (ay + by) / 2 + 6, x2, by);
          g.stroke();
        }
      }
    };
    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} className="title-scene" />;
}
