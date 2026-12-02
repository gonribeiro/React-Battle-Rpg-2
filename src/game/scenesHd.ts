// Story scenes redrawn natively in high detail (384×216), with the same pixel-art language as the 32×32 maps:
// dithered shading, textures from noise, outlined figures. Scenes drawn here: hospital, factory office, stairs.
import { Art, hash, hex, noise, ramp, shade, type RGB } from './sceneArt';

type G = CanvasRenderingContext2D;
export interface HdScene { background: (g: G) => void; anim?: (g: G, t: number) => void; flipped?: boolean }

const W = 384;
const H = 216;
const px = (g: G, c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

// ---------------------------------------------------------------- shared palettes
const SKIN = ramp('#7a4430', '#a8684a', '#c8845e', '#e2a078', '#f2ba92', '#fcd4b0');
const METAL = ramp('#3a424a', '#5a646e', '#7c8892', '#a2aeb8', '#ccd6de', '#eef4f8');
const COAT = ramp('#7e8c96', '#a4b0b8', '#c6d0d6', '#e2e8ec', '#f4f8fa', '#ffffff');
const SHEET = ramp('#8a9aa2', '#b0bec4', '#d0dade', '#e8eef0', '#f8fbfb');
const OUTLINE: RGB = hex('#181a22');

// ---------------------------------------------------------------- Hospital (Adriana's father; the doctor's news)
function hospital(a: Art) {
  const WALL = ramp('#4e6e6c', '#5e807c', '#6e928c', '#80a49c', '#94b6ac', '#a8c6bc');
  const WAINSCOT = ramp('#3e5a5a', '#4a6868', '#587878', '#668886');
  const FLOOR = ramp('#3c4a50', '#4a5a60', '#5a6c72', '#6c7e84', '#80949a', '#98acb0');
  const lamp = (x: number, y: number) => Math.max(0, 1 - Math.hypot((x - 208) / 230, (y - 8) / 150));
  // wall: lit by the ceiling lamp, faint plaster texture
  a.rect(0, 0, W, 112, (x, y) => shade(WALL, 0.18 + lamp(x, y) * 0.62 + (noise(x, y, 7, 1) - 0.5) * 0.12, x, y));
  // chair rail and wainscot panels below it
  a.rect(0, 112, W, 30, (x, y) => shade(WAINSCOT, 0.25 + lamp(x, y) * 0.55 + (noise(x, y, 5, 2) - 0.5) * 0.1, x, y));
  for (let x = 6; x < W; x += 64) { // recessed panels
    a.rect(x, 118, 54, 1, hex('#34504e'));
    a.rect(x, 118, 1, 18, hex('#34504e'));
    a.rect(x, 136, 54, 1, (xx, yy) => shade(WAINSCOT, 0.55 + lamp(xx, yy) * 0.4, xx, yy));
    a.rect(x + 54, 118, 1, 19, (xx, yy) => shade(WAINSCOT, 0.55 + lamp(xx, yy) * 0.4, xx, yy));
  }
  a.rect(0, 109, W, 3, hex('#d6e4de'));
  a.rect(0, 112, W, 1, hex('#8aa8a0'));
  a.rect(0, 138, W, 4, hex('#2e3e40')); // baseboard
  a.rect(0, 138, W, 1, hex('#56706e'));
  // ceiling and the fluorescent lamp
  a.rect(0, 0, W, 6, hex('#b8ccc6'));
  a.rect(0, 6, W, 1, hex('#7e9a94'));
  a.rect(160, 4, 96, 7, hex('#8a9a9c'));
  a.rect(162, 6, 92, 4, hex('#f6fffd'));
  a.rect(162, 9, 92, 1, hex('#d6ece8'));
  // tiled floor in light perspective, glossy (the lamp reflects on it)
  const VPY = -260;
  for (let y = 142; y < H; y++) {
    const k = (y - VPY) / (216 - VPY);
    const rowLines = [142, 149, 158, 169, 183, 200];
    const row = rowLines.filter((r) => y >= r).length;
    for (let x = 0; x < W; x++) {
      const tw = 52 * k;
      const col = Math.floor((x - 192) / tw);
      const gx = ((x - 192) / tw) - col;
      const onLine = rowLines.includes(y) || gx < 0.02 || gx > 0.98;
      const shine = Math.max(0, 1 - Math.hypot((x - 208) / 90, (y - 152) / 9)) * 0.35;
      const v = 0.4 + (hash(col, row, 3) - 0.5) * 0.12 + (noise(x, y, 6, 4) - 0.5) * 0.1 + shine - (y - 142) * 0.0015;
      a.set(x, y, onLine ? shade(FLOOR, v - 0.3, x, y) : shade(FLOOR, v, x, y));
    }
  }

  // ---- window with the night (moon, stars, trees) and a curtain
  const SKY = ramp('#070b1c', '#0b1228', '#111a36', '#182446', '#203058');
  a.rect(36, 22, 92, 78, hex('#c4d4d0')); // frame
  a.rect(36, 22, 92, 2, hex('#eef6f4'));
  a.rect(36, 98, 92, 2, hex('#8aa09c'));
  a.rect(41, 27, 82, 68, (x, y) => shade(SKY, (y - 27) / 68 + (noise(x, y, 9, 6) - 0.5) * 0.15, x, y));
  // moon with a soft halo and craters
  const mx = 98, my = 44;
  a.region(mx - 22, my - 22, mx + 22, my + 22, (x, y) => Math.hypot(x - mx, y - my) < 21, (x, y) => {
    const d = Math.hypot(x - mx, y - my);
    return d > 10 && (21 - d) / 11 > 0.3 + hash(x, y, 7) * 0.7 ? hex('#2a3868') : null;
  });
  a.ellipse(mx, my, 10, 10, (x, y) => {
    const crater = noise(x * 1.0, y * 1.0, 4, 8) > 0.62;
    const v = 0.75 - ((x - mx) + (y - my)) / 40 + (crater ? -0.25 : 0);
    return shade(ramp('#8a92b8', '#a8b0d2', '#c8cee6', '#e4e8f6', '#ffffff'), v, x, y);
  });
  for (let i = 0; i < 26; i++) {
    const x = 42 + Math.floor(hash(i, 1, 9) * 80), y = 28 + Math.floor(hash(i, 2, 9) * 40);
    if (Math.hypot(x - mx, y - my) > 14) a.set(x, y, hash(i, 3, 9) > 0.7 ? hex('#ffffff') : hex('#7a86b8'));
  }
  // tree tops and a distant building at the bottom of the window
  a.region(41, 70, 122, 94, (x, y) => y > 82 - noise(x, 0, 6, 10) * 12 - (x > 60 && x < 78 ? 10 : 0), (x, y) => {
    if (x > 60 && x < 78 && y > 72 && y < 88 && (x % 5 === 2) && (y % 5 === 1) && hash(x, y, 11) > 0.4) return hex('#e8c86a');
    return shade(ramp('#04060c', '#080c16', '#0c1220'), noise(x, y, 4, 12), x, y);
  });
  a.rect(80, 27, 3, 68, hex('#c4d4d0')); // mullions
  a.rect(41, 59, 82, 3, hex('#c4d4d0'));
  a.rect(80, 27, 1, 68, hex('#eef6f4'));
  a.rect(41, 59, 82, 1, hex('#eef6f4'));
  for (let i = 0; i < 18; i++) a.set(46 + i, 70 - i, hex('#ffffff'), 0.12); // glass reflection
  for (let i = 0; i < 10; i++) a.set(88 + i, 92 - i, hex('#ffffff'), 0.12);
  a.rect(30, 100, 104, 5, hex('#dbe8e4')); // sill
  a.rect(30, 104, 104, 1, hex('#94aaa4'));
  a.rect(30, 105, 104, 3, hex('#3e5856'), 0.5);
  // curtain gathered on the left, with folds
  a.rect(22, 14, 120, 3, hex('#6c7880'));
  a.poly([[22, 17], [48, 17], [44, 60], [38, 112], [20, 112]], (x, y) =>
    shade(ramp('#4e7462', '#5e8872', '#709c84', '#86b298', '#9cc6aa'), 0.5 + Math.sin(x * 0.55 + y * 0.04) * 0.3 - (y - 17) * 0.002 + lamp(x, y) * 0.2, x, y));
  a.poly([[22, 17], [48, 17], [44, 60], [38, 112], [20, 112]], (x, y) => (x > 40 - (y - 17) * 0.1 ? hex('#3c5a4c') : null));

  // ---- heart monitor on its stand (screen drawn by the animation)
  a.rect(357, 96, 3, 98, (x, y) => shade(METAL, 0.45 + (x === 357 ? 0.3 : 0), x, y));
  a.poly([[344, 198], [372, 198], [366, 194], [350, 194]], (x, y) => shade(METAL, 0.3, x, y));
  a.rect(326, 44, 58, 52, (x, y) => shade(ramp('#1a1e24', '#252b32', '#30373f', '#3c444e'), 0.55 - (y - 44) / 120 + (x < 330 ? 0.3 : 0), x, y));
  a.rect(326, 44, 58, 1, hex('#5a6470'));
  a.rect(330, 48, 50, 34, hex('#03100a'));
  for (const [i, c] of ['#e83a3a', '#f0c030', '#3ae070'].entries()) a.rect(334 + i * 7, 87, 3, 3, hex(c));
  a.ellipse(372, 88, 3, 3, (x, y) => shade(METAL, 0.6 - (y - 88) / 6, x, y));
  // its green glow on the wall
  a.region(300, 20, 384, 120, (x, y) => hash(x, y, 13) < 0.25 * Math.max(0, 1 - Math.hypot((x - 355) / 50, (y - 64) / 42)), hex('#5ae08a'), 0.18);

  // ---- IV stand and bag
  a.rect(147, 32, 2, 164, (x, y) => shade(METAL, x === 147 ? 0.85 : 0.45, x, y));
  a.rect(139, 32, 18, 2, (x, y) => shade(METAL, 0.7, x, y));
  for (const dx of [-16, -7, 8, 17]) a.line(148, 194, 148 + dx, 200, (x, y) => shade(METAL, 0.4, x, y));
  for (const dx of [-16, -7, 8, 17]) a.ellipse(148 + dx, 201, 1.5, 1.5, hex('#22262c'));
  a.poly([[138, 36], [158, 36], [160, 62], [154, 70], [142, 70], [136, 62]], hex('#dceef6'), 0.75); // bag
  a.poly([[137, 48], [159, 48], [160, 62], [154, 70], [142, 70], [136, 62]], (x, y) => shade(ramp('#5ea890', '#7cc4aa', '#9cdcc2', '#c4f0de'), 0.6 - (y - 48) / 50 + (x < 141 ? 0.3 : 0), x, y), 0.85);
  a.rect(141, 39, 10, 6, hex('#ffffff'));
  a.rect(142, 41, 7, 1, hex('#8a9aa2'));
  a.rect(142, 43, 5, 1, hex('#8a9aa2'));
  a.rect(139, 38, 1, 22, hex('#ffffff'), 0.7);
  a.rect(146, 70, 3, 3, hex('#c8d8de'));
  a.rect(144, 73, 7, 12, hex('#e8f6fa'), 0.6); // drip chamber
  a.rect(144, 80, 7, 5, hex('#9cdcc2'), 0.8);
  a.rect(144, 73, 1, 12, hex('#ffffff'), 0.8);

  // ---- bed (metal frame, mattress, pillow, sheet, blanket)
  a.ellipse(256, 196, 92, 5, hex('#000000'), 0.3); // shadow under the bed
  for (const x of [182, 330]) { a.rect(x, 160, 4, 32, (xx, yy) => shade(METAL, xx === x ? 0.7 : 0.35, xx, yy)); a.ellipse(x + 2, 194, 4, 3, hex('#1c2026')); a.rect(x + 1, 192, 2, 1, hex('#5a646e')); }
  a.rect(176, 152, 164, 10, (x, y) => shade(METAL, 0.65 - (y - 152) * 0.06, x, y)); // frame side
  a.rect(176, 152, 164, 1, hex('#e6eef4'));
  a.rect(170, 96, 6, 98, (x, y) => shade(METAL, 0.35 + (x - 170) * 0.1, x, y)); // headboard posts
  a.rect(170, 94, 22, 4, (x, y) => shade(METAL, 0.8 - (y - 94) * 0.15, x, y));
  a.rect(186, 96, 6, 60, (x, y) => shade(METAL, 0.35 + (x - 186) * 0.1, x, y));
  a.rect(176, 108, 10, 3, (x, y) => shade(METAL, 0.6, x, y));
  a.rect(176, 122, 10, 3, (x, y) => shade(METAL, 0.6, x, y));
  a.rect(336, 116, 6, 78, (x, y) => shade(METAL, 0.35 + (x - 336) * 0.1, x, y)); // footboard
  a.rect(330, 114, 14, 4, (x, y) => shade(METAL, 0.8 - (y - 114) * 0.15, x, y));
  a.rect(178, 132, 158, 22, (x, y) => shade(SHEET, 0.72 - (y - 132) * 0.025 + Math.sin(x * 0.2) * 0.05, x, y)); // mattress + sheet
  a.ellipse(206, 126, 22, 9, (x, y) => shade(SHEET, 0.95 - ((y - 126) / 9) * 0.35 - ((x - 206) / 22) * 0.15, x, y)); // pillow
  a.line(192, 126, 202, 124, hex('#b0bec4'));
  a.line(214, 128, 222, 126, hex('#b0bec4'));
  // patient asleep (head on the pillow, one arm over the blanket with the IV)
  const P = 2;
  a.ellipse(206, 118, 9, 8, (x, y) => shade(SKIN, 0.62 - (x - 206) / 30 - (y - 118) / 40, x, y), 1, P);
  a.region(196, 108, 214, 122, (x, y) => ((x - 204) / 9) ** 2 + ((y - 115) / 7) ** 2 <= 1 && (y < 115 || x < 201), (x, y) => shade(ramp('#160e0a', '#241810', '#342418', '#463220'), 0.5 + noise(x, y, 2, 14) * 0.4 - (y - 108) / 30, x, y), 1, P);
  a.rect(207, 118, 4, 1, hex('#7a4a34')); // closed eye
  a.rect(207, 116, 4, 1, hex('#3a2418')); // eyebrow
  a.set(215, 120, SKIN[3], 1, P); a.set(215, 121, SKIN[2], 1, P); // nose
  a.rect(209, 124, 3, 1, hex('#a0604c'));
  a.set(200, 119, SKIN[1]); a.set(200, 120, SKIN[1]); // ear
  // hospital gown at the shoulder (the rest of the body is under the blanket)
  a.ellipse(220, 131, 8, 6, (x, y) => ((x * 2 + y) % 7 === 0 ? hex('#7e9eb0') : shade(ramp('#8aa6b6', '#a6c0ce', '#c0d6e2'), 0.75 - (y - 125) / 16 - (x - 212) / 40, x, y)), 1, P);
  // blanket over the body: its top edge rises over the chest, the hips and the feet
  const BL = ramp('#1c3a66', '#24497c', '#2e5a94', '#3a6eac', '#4e86c4', '#6aa0d8');
  const bump = (x: number, c: number, w: number) => Math.max(0, 1 - ((x - c) / w) ** 2);
  const topY = (x: number) => 132 - 8 * bump(x, 240, 20) - 5 * bump(x, 274, 16) - 3 * bump(x, 300, 14) - 8 * bump(x, 326, 7) - 2 * bump(x, 222, 8);
  const fold = (x: number, y: number) => Math.sin(x * 0.09 + Math.sin(y * 0.2) * 0.8) * 0.12 + Math.sin(x * 0.23 + 1) * 0.05;
  a.region(216, 116, 338, 153, (x, y) => y >= topY(x), (x, y) => {
    const fromTop = y - topY(x);
    if (x < 258 && fromTop < 3) return shade(SHEET, 0.85 - fromTop * 0.15, x, y); // the sheet folded over the blanket
    return shade(BL, 0.6 + fold(x, y) - fromTop * 0.022 + (fromTop < 2 ? 0.2 : 0), x, y);
  }, 1, P);
  a.poly([[216, 152], [338, 152], [339, 168], [216, 166]], (x, y) => shade(BL, 0.3 + fold(x, 0) * 1.2 - (y - 152) * 0.012, x, y)); // hanging over the side
  // arm resting on the chest, with the IV
  a.poly([[216, 127], [232, 122], [234, 127], [219, 133]], (x, y) => shade(ramp('#8aa6b6', '#a6c0ce', '#c0d6e2'), 0.65 - (y - 122) / 16, x, y), 1, P); // sleeve
  a.poly([[232, 122], [248, 121], [249, 126], [234, 127]], (x, y) => shade(SKIN, 0.66 - (y - 121) / 10, x, y), 1, P);
  a.ellipse(252, 123.5, 4, 3, (x, y) => shade(SKIN, 0.66 - (y - 123) / 8, x, y), 1, P);
  a.rect(238, 121, 5, 5, hex('#f4f8f8'), 1, P); // tape over the catheter
  a.outline(P, hex('#2a1c18'));
  // IV line from the drip chamber to the arm
  a.curve([[147, 85], [150, 108], [172, 118], [210, 120], [240, 123]], hex('#d6eef4'));
  a.curve([[148, 86], [151, 109], [173, 119], [210, 121], [240, 124]], hex('#6a8a94'), 1, 0.4);
  a.rect(148, 100, 4, 3, hex('#4a80c0')); // roller clamp

  // ---- the doctor (gray hair, glasses, lab coat, stethoscope, clipboard), a little to the right of the patient
  a.ox = 26;
  const D = 1;
  const cx = 276;
  a.ellipse(cx, 206, 26, 4, hex('#000000'), 0.35);
  // shoes and trousers
  const TR = ramp('#161a26', '#20283a', '#2c364c', '#3a465e', '#4a5874');
  a.poly([[262, 172], [275, 172], [274, 201], [263, 201]], (x, y) => shade(TR, 0.55 - (x - 262) / 30 + Math.sin(y * 0.3) * 0.05, x, y), 1, D);
  a.poly([[277, 172], [291, 172], [289, 201], [278, 201]], (x, y) => shade(TR, 0.4 - (x - 277) / 30, x, y), 1, D);
  a.poly([[259, 200], [275, 200], [276, 206], [256, 206], [256, 203]], (x, y) => shade(ramp('#0c0e14', '#1a1d26', '#30343e', '#565a66'), 0.5 - (y - 200) / 8 - (x - 256) / 60, x, y), 1, D);
  a.poly([[278, 200], [292, 200], [296, 203], [296, 206], [278, 206]], (x, y) => shade(ramp('#0c0e14', '#1a1d26', '#30343e', '#565a66'), 0.4 - (y - 200) / 8, x, y), 1, D);
  // lab coat
  const coatV = (x: number, y: number) => 0.8 - (x - cx) / 70 + Math.sin((x - cx) * 0.38) * 0.07 - (y - 100) * 0.0015;
  a.poly([[256, 101], [296, 101], [302, 176], [250, 176]], (x, y) => shade(COAT, coatV(x, y), x, y), 1, D);
  // far arm (hanging) and hand
  a.poly([[296, 102], [303, 108], [307, 158], [298, 160], [294, 120]], (x, y) => shade(COAT, 0.5 - (x - 296) / 40, x, y), 1, D);
  a.rect(298, 156, 9, 2, (x, y) => shade(COAT, 0.4, x, y), 1, D);
  a.ellipse(303, 163, 3.5, 4.5, (x, y) => shade(SKIN, 0.45 - (y - 163) / 14, x, y), 1, D);
  // shirt, collar and tie in the opening of the coat
  a.poly([[268, 100], [284, 100], [276, 126]], (x, y) => shade(ramp('#4a7aa6', '#5e90bc', '#78a8d0', '#96c0e2'), 0.65 - (y - 100) / 50, x, y), 1, D);
  a.poly([[268, 100], [276, 106], [272, 110]], hex('#e8f2fa'), 1, D);
  a.poly([[284, 100], [276, 106], [280, 110]], hex('#c8d8e6'), 1, D);
  a.poly([[274, 105], [278, 105], [279, 108], [273, 108]], hex('#5a1820'), 1, D);
  a.poly([[273, 108], [279, 108], [280, 122], [276, 126], [272, 122]], (x, y) => shade(ramp('#4a1018', '#6a1a24', '#8a2632', '#a83a44'), 0.6 - (x - 273) / 14 + ((y + x) % 6 === 0 ? 0.25 : 0), x, y), 1, D);
  // lapels, the front edge, buttons and pockets
  a.line(268, 100, 274, 126, hex('#98a6ae'));
  a.line(284, 100, 278, 126, hex('#7e8c96'));
  a.line(268, 101, 262, 110, hex('#a4b0b8'));
  a.line(262, 110, 270, 116, hex('#a4b0b8'));
  a.line(284, 101, 290, 110, hex('#8e9ca4'));
  a.line(290, 110, 282, 116, hex('#8e9ca4'));
  a.line(276, 126, 276, 176, hex('#9aa6ae'));
  for (const y of [134, 148, 162]) { a.set(278, y, hex('#b8c4cc')); a.set(279, y, hex('#e8eef2')); }
  a.rect(283, 118, 10, 1, hex('#9aa6ae')); // chest pocket with pens
  a.rect(285, 113, 2, 6, hex('#2a4aa0'));
  a.rect(288, 114, 2, 5, hex('#b02a2a'));
  a.set(286, 113, hex('#dfe6ec'));
  a.rect(256, 152, 12, 1, hex('#a4b0b8'));
  a.rect(284, 152, 12, 1, hex('#8e9ca4'));
  a.rect(250, 175, 52, 1, hex('#8e9ca4'));
  // neck and head
  a.rect(271, 94, 10, 8, (x, y) => shade(SKIN, 0.3 + (281 - x) / 40, x, y), 1, D);
  a.ellipse(276, 85, 9, 11, (x, y) => shade(SKIN, 0.78 - (x - 276) / 26 - (y - 85) / 44, x, y), 1, D);
  a.region(266, 95, 286, 98, (x, y) => ((x - 276) / 7) ** 2 + ((y - 93) / 4) ** 2 <= 1 && y > 94, hex('#b07250'), 1, D); // chin shadow
  a.ellipse(266.5, 87, 2, 3.5, (x, y) => shade(SKIN, 0.62, x, y), 1, D); // ears
  a.ellipse(285.5, 87, 2, 3.5, (x, y) => shade(SKIN, 0.4, x, y), 1, D);
  a.set(266, 87, SKIN[2]); a.set(286, 87, SKIN[1]);
  const HAIR = ramp('#4a4c54', '#686a74', '#888a94', '#a8aab4', '#c8cad2', '#e4e6ec');
  a.region(264, 70, 288, 90, (x, y) => {
    const inCap = ((x - 276) / 10.5) ** 2 + ((y - 81) / 10.5) ** 2 <= 1;
    const forehead = y > 77 + Math.abs(x - 276) * 0.12 && Math.abs(x - 276) < 7.5;
    const temples = Math.abs(x - 276) >= 7.5 && y < 85;
    return inCap && (!forehead && (y < 79 || temples));
  }, (x, y) => shade(HAIR, 0.68 - (x - 276) / 26 + Math.sin(x * 1.4 + y * 0.5) * 0.12 - (y - 72) / 60, x, y), 1, D);
  // eyebrows, eyes behind glasses, nose, mouth, mustache
  a.rect(269, 81, 4, 1, hex('#5a5c64')); a.rect(279, 81, 4, 1, hex('#5a5c64'));
  a.set(268, 82, hex('#5a5c64')); a.set(283, 82, hex('#5a5c64'));
  for (const ex of [269, 279]) {
    a.rect(ex, 84, 4, 2, hex('#f2eee6'));
    a.rect(ex, 84, 2, 2, hex('#2a1c18')); // looking down-left, at the patient
    a.rect(ex - 1, 83, 6, 1, hex('#5a3828'));
  }
  const GL = hex('#2a2a32');
  for (const gx of [267, 277]) { a.rect(gx, 82, 8, 1, GL); a.rect(gx, 87, 8, 1, GL); a.rect(gx, 82, 1, 6, GL); a.rect(gx + 7, 82, 1, 6, GL); a.set(gx + 1, 83, hex('#ffffff'), 0.7); }
  a.rect(275, 84, 2, 1, GL);
  a.rect(264, 84, 3, 1, GL); a.rect(285, 84, 2, 1, GL);
  a.rect(277, 86, 1, 5, hex('#c07a56')); a.set(276, 90, SKIN[5]); a.set(277, 91, hex('#9a5a40')); a.set(275, 91, hex('#b06a4c'));
  a.rect(271, 92, 11, 2, (x, y) => shade(HAIR, 0.55 - (x - 271) / 20, x, y)); // gray mustache
  a.rect(273, 95, 6, 1, hex('#9a5444'));
  // stethoscope around the neck
  const ST = hex('#1e2228');
  a.curve([[269, 100], [264, 112], [266, 126], [271, 134]], ST, 2, 1, D);
  a.curve([[284, 100], [288, 112], [285, 126], [280, 134]], ST, 2, 1, D);
  a.curve([[268, 101], [263, 112], [265, 125]], hex('#4a505c'), 1, 1, D);
  a.ellipse(275.5, 137, 3.5, 3.5, (x, y) => shade(METAL, 0.85 - ((x - 275) + (y - 137)) / 8, x, y), 1, D);
  a.ellipse(275.5, 137, 1.5, 1.5, hex('#5a646e'), 1, D);
  // near arm hanging down, the hand holding the clipboard by its edge
  a.poly([[256, 102], [249, 107], [246, 138], [255, 140], [260, 114]], (x, y) => shade(COAT, 0.82 - (x - 246) / 50, x, y), 1, D);
  a.poly([[246, 137], [255, 139], [258, 154], [249, 156]], (x, y) => shade(COAT, 0.72 - (y - 137) / 50 - (x - 246) / 40, x, y), 1, D);
  a.rect(248, 153, 10, 3, (x, y) => shade(COAT, 0.42, x, y), 1, D); // cuff
  const CB = 3;
  a.rect(226, 134, 26, 36, (x, y) => shade(ramp('#4a2c14', '#6a4220', '#8a5a2e', '#a8743e'), 0.6 - (y - 134) / 60 + (x < 228 ? 0.3 : 0), x, y), 1, CB);
  a.rect(229, 138, 20, 29, (x, y) => shade(ramp('#c8c2b0', '#e2dccc', '#f4f0e4', '#fdfbf4'), 0.85 - (y - 138) / 80, x, y), 1, CB);
  a.rect(231, 142, 12, 1, hex('#c03030'));
  for (let y = 146; y < 164; y += 3) a.rect(231, y, 10 + Math.floor(hash(y, 1, 15) * 6), 1, hex('#9a968a'));
  a.rect(234, 131, 10, 5, (x, y) => shade(METAL, 0.9 - (y - 131) / 8, x, y), 1, CB);
  a.rect(237, 130, 4, 1, hex('#5a646e'), 1, CB);
  a.outline(CB, hex('#20160c'));
  a.ellipse(253, 159, 3.5, 4, (x, y) => shade(SKIN, 0.68 - (y - 159) / 10 - (x - 253) / 20, x, y), 1, D); // hand
  a.rect(249, 157, 2, 1, SKIN[2], 1, D); a.rect(249, 160, 2, 1, SKIN[2], 1, D); // fingers over the board
  a.rect(250, 158, 1, 1, hex('#b07250'), 1, D);
  a.ox = 0;
  a.outline(D, OUTLINE);
}

const hospitalScene: HdScene = {
  background(g) { const a = new Art(W, H); hospital(a); a.draw(g); },
  anim(g, t) {
    // the heart monitor: grid, a running ECG trace with a fading tail, and the readings
    px(g, '#03100a', 330, 48, 50, 34);
    for (let x = 330; x < 380; x += 6) for (let y = 50; y < 82; y += 6) px(g, '#0a2416', x, y);
    const head = Math.floor(t * 30) % 40;
    let last = 66;
    for (let i = 0; i < 40; i++) {
      const k = (i + 400 - head) % 40; // age of the trace at this column
      const ph = (i % 20);
      const y = ph === 8 ? 62 : ph === 9 ? 54 : ph === 10 ? 74 : ph === 11 ? 64 : ph === 13 ? 63 : 66;
      const c = k < 3 ? '#c8ffd8' : k < 26 ? '#3ae070' : k < 34 ? '#1c7a3e' : '#0e3a20';
      const x = 332 + i;
      if (k === 39) { last = y; continue; } // gap right after the head
      px(g, c, x, Math.min(y, last), 1, Math.abs(y - last) + 1);
      last = y;
    }
    px(g, '#3ae070', 372, 52, 6, 1); px(g, '#3ae070', 372, 55, 4, 1); // "72" readings, as little bars
    px(g, '#f0c030', 372, 60, 5, 1); px(g, '#5ac8f0', 372, 70, 6, 1);
    if (Math.floor(t * 30) % 20 < 3) px(g, '#e83a3a', 375, 76, 3, 3); // heartbeat light
    // IV drip
    const d = (t * 1.1) % 1;
    px(g, '#e8f6fa', 145, 74, 5, 6);
    if (d < 0.75) px(g, '#9cdcc2', 147, 74 + Math.floor(d * 7), 1, 2);
  },
};

// ---------------------------------------------------------------- Abandoned office (Adriana searching the rooms)
// Night: the only light is the moon through broken blinds, falling in stripes over the desk and the floor.
function office(a: Art) {
  const WALL = ramp('#16181c', '#1e2125', '#272a2e', '#303438', '#3a3e40', '#46494a');
  const WOODP = ramp('#120c08', '#1a120c', '#241a10', '#302216', '#3c2c1c');
  // light stripes: each gap between blinds throws a band; the bands slant down-left
  const lit = (x: number, y: number) => {
    if (y < 104) return 0;
    const sx = x + (y - 104) * 0.55; // where this point's ray leaves the window (x on the window bottom)
    if (sx < 262 || sx > 356) return 0;
    const band = ((y - 104) * 0.9) % 10;
    const broken = sx > 300 && sx < 318; // a few slats are missing there: a wider patch of light
    return broken || band < 5 ? 1 - Math.min(1, (y - 104) / 160) * 0.4 : 0;
  };
  // wall: dirty paint above, dark wood panels below, damp stains and peeling paint
  for (let y = 0; y < 140; y++) for (let x = 0; x < W; x++) {
    let c: RGB;
    if (y < 8) c = shade(WALL, 0.08 + noise(x, y, 6, 50) * 0.1, x, y);
    else if (y < 100) {
      const stain = noise(x, y * 0.6, 14, 51) > 0.66 && y < 60 ? -0.18 : 0;
      const peel = noise(x, y, 5, 52) > 0.78 ? 0.2 : 0;
      c = shade(WALL, 0.32 + (noise(x, y, 8, 53) - 0.5) * 0.16 + stain + peel - Math.abs(x - 300) / 900, x, y);
    } else {
      const board = (x % 18) === 0;
      c = shade(WOODP, 0.45 + (noise(x * 0.3, y * 3, 4, 54) - 0.5) * 0.3 - (board ? 0.35 : 0) - (y < 103 ? -0.3 : 0), x, y);
    }
    a.set(x, y, c);
  }
  a.rect(0, 8, W, 1, hex('#0c0d10'));
  a.rect(0, 136, W, 4, hex('#0c0a08'));
  // floor: faded checkered linoleum in light perspective, with the moon stripes
  const VPY = -260;
  for (let y = 140; y < H; y++) {
    const k = (y - VPY) / (216 - VPY);
    for (let x = 0; x < W; x++) {
      const tw = 30 * k;
      const col = Math.floor((x - 192) / tw);
      const row = Math.floor(Math.log(y - 120) * 7);
      const dark = (col + row) % 2 === 0;
      const v = 0.2 + (dark ? -0.06 : 0.04) + (noise(x, y, 5, 55) - 0.5) * 0.12 + lit(x, y) * 0.32;
      a.set(x, y, shade(ramp('#0e0f12', '#16181c', '#20232a', '#2c3038', '#3c4250', '#525a6c'), v, x, y));
    }
  }
  // window with the night sky, behind broken venetian blinds
  a.rect(258, 18, 102, 90, hex('#2a2c30'));
  a.rect(262, 22, 94, 82, (x, y) => shade(ramp('#070b1c', '#0c1430', '#14204a', '#1e2e60'), (y - 22) / 82 + noise(x, y, 7, 56) * 0.2, x, y));
  a.ellipse(330, 40, 7, 7, (x, y) => shade(ramp('#9aa2c8', '#c8cee6', '#eef0fa'), 0.8 - ((x - 330) + (y - 40)) / 20, x, y));
  for (let y = 24; y < 104; y += 5) {
    for (let x = 262; x < 356; x++) {
      const missing = x > 300 && x < 318 && y > 40 && y < 80; // torn slats
      const hanging = x > 336 && y > 70; // a few slats hang down crooked
      if (missing) continue;
      const yy = hanging ? y + Math.round((x - 336) * 0.25) : y;
      a.set(x, yy, shade(ramp('#3a3e46', '#565c66', '#7a8290', '#9aa4b4'), 0.5 + (x % 7 === 0 ? -0.2 : 0) + ((x - 262) / 300), x, yy));
      a.set(x, yy + 1, shade(ramp('#2a2e34', '#3e444c', '#565c66'), 0.5, x, yy + 1));
    }
  }
  a.line(266, 18, 266, 104, hex('#c8ccd4'), 0.5); a.line(350, 18, 350, 98, hex('#c8ccd4'), 0.5); // cords
  a.rect(254, 104, 110, 4, hex('#3a3c40')); a.rect(254, 104, 110, 1, hex('#5a5e64'));
  // filing cabinets on the left, one drawer pulled out with folders
  const CAB = ramp('#14181a', '#1e2428', '#2a3236', '#364046', '#445058', '#56646c');
  for (const [cx2, open] of [[16, -1], [60, 1]] as const) {
    a.rect(cx2, 60, 42, 112, (x, y) => shade(CAB, 0.38 + (x - cx2 < 3 ? 0.25 : 0) - (y - 60) / 500 + (noise(x, y, 4, 58) - 0.5) * 0.1, x, y), 1, 7);
    for (let i = 0; i < 4; i++) {
      const dy = 63 + i * 27;
      const pulled = open === i ? 6 : 0;
      a.rect(cx2 + 3 - pulled, dy, 36 + pulled, 24, (x, y) => shade(CAB, 0.45 + (y === dy ? 0.25 : 0) - (y - dy) / 80, x, y), 1, 7);
      a.rect(cx2 + 15 - pulled, dy + 6, 12, 3, (x, y) => shade(METAL, 0.6 - (y - dy - 6) * 0.2, x, y), 1, 7);
      a.rect(cx2 + 17 - pulled, dy + 11, 8, 4, hex('#c8c0a4'), 1, 7); // label holder
      if (pulled) for (let f = 0; f < 6; f++) a.rect(cx2 - 2 + f * 6, dy - 6 + (f % 2) * 2, 5, 8, shade(ramp('#3a3220', '#4e4428', '#625632'), 0.4 + (f % 3) * 0.25, f, 0), 1, 7);
    }
    a.rect(cx2, 170, 42, 3, hex('#08090a'));
  }
  a.outline(7, hex('#060708'));
  // papers scattered on the floor near the cabinets
  for (let i = 0; i < 9; i++) {
    const x = 20 + Math.floor(hash(i, 1, 59) * 130), y = 176 + Math.floor(hash(i, 2, 59) * 34);
    const w2 = 9 + Math.floor(hash(i, 3, 59) * 4), sk = hash(i, 4, 59) > 0.5 ? 1 : -1;
    a.poly([[x, y], [x + w2, y + sk * 2], [x + w2 + 1, y + 7 + sk * 2], [x + 1, y + 7]], (xx, yy) => shade(ramp('#5a5c60', '#7a7c80', '#9a9ca0', '#c8cacc'), 0.55 + lit(xx, yy) * 0.4, xx, yy));
    a.rect(x + 2, y + 3, w2 - 4, 1, hex('#4a4c50'), 0.8);
  }
  // cork board with notes, a chart and a photo; a stopped wall clock
  a.rect(118, 30, 76, 50, hex('#2a1c10'));
  a.rect(120, 32, 72, 46, (x, y) => shade(ramp('#3a2814', '#4a341a', '#5a4022', '#6a4c2a'), 0.4 + hash(x, y, 60) * 0.3, x, y));
  const note = (x: number, y: number, w2: number, h2: number, c: string, pin: string) => {
    a.rect(x, y, w2, h2, (xx, yy) => shade(ramp('#3a3a36', '#5a5a54', hex(c).join() === '0,0,0' ? '#000' : c), 0.6 - (yy - y) / 60, xx, yy));
    for (let ly = y + 4; ly < y + h2 - 2; ly += 3) a.rect(x + 2, ly, w2 - 4 - (ly % 2) * 3, 1, hex('#3a3a36'), 0.7);
    a.rect(x + Math.floor(w2 / 2), y, 2, 2, hex(pin));
  };
  note(124, 36, 18, 22, '#b8b4a4', '#c03030');
  note(146, 40, 14, 16, '#a8a070', '#3060c0');
  note(176, 52, 13, 20, '#b0aca0', '#c03030');
  a.rect(150, 58, 24, 18, hex('#a8a498')); // chart: a line going down
  a.line(152, 61, 160, 64, hex('#8a2020')); a.line(160, 64, 166, 70, hex('#8a2020')); a.line(166, 70, 172, 73, hex('#8a2020'));
  a.rect(152, 74, 20, 1, hex('#4a4a44'));
  a.rect(164, 34, 12, 14, hex('#5a5048')); a.rect(165, 35, 10, 9, hex('#3a4a5a')); a.rect(167, 38, 3, 4, hex('#a88a6a')); a.rect(171, 37, 3, 5, hex('#a88a6a')); // photo
  a.ellipse(224, 46, 10, 10, (x, y) => shade(ramp('#1a1c20', '#2a2c30', '#3a3c40'), 0.6 - (y - 46) / 30, x, y));
  a.ellipse(224, 46, 8, 8, (x, y) => shade(ramp('#6a6c66', '#8a8c84', '#a8aa9e'), 0.6 - ((x - 224) + (y - 46)) / 30, x, y));
  a.line(224, 46, 224, 40, hex('#1a1a1a')); a.line(224, 46, 228, 49, hex('#1a1a1a'));
  a.line(219, 41, 229, 51, hex('#d8dcd0'), 0.6); // cracked glass
  // fluorescent lamp hanging down by one chain
  a.line(150, 8, 150, 14, hex('#4a4c50'));
  a.poly([[146, 14], [154, 13], [214, 46], [208, 50]], (x, y) => shade(ramp('#1e2024', '#2c2e34', '#3c3e44', '#56585e'), 0.5 + (y - 13 - (x - 146) * 0.55) / 8, x, y), 1, 8);
  a.line(149, 16, 209, 47, hex('#6a6e74'), 1, 8);
  a.outline(8, hex('#08090a'));
  a.line(212, 48, 216, 56, hex('#2a2c30')); a.line(216, 56, 213, 62, hex('#2a2c30')); // loose wire
  // dead potted plant
  a.poly([[104, 152], [120, 152], [118, 170], [106, 170]], (x, y) => shade(ramp('#2a1408', '#3e1e0c', '#5a2c12'), 0.6 - (x - 104) / 30, x, y), 1, 9);
  a.rect(103, 150, 18, 3, hex('#4a240e'), 1, 9);
  for (const [dx, dy, ex, ey] of [[112, 150, 104, 130], [112, 150, 122, 128], [112, 150, 113, 122], [112, 150, 98, 142], [112, 150, 126, 140]]) a.curve([[dx, dy], [(dx + ex) / 2, Math.min(dy, ey) - 4], [ex, ey + 6]], hex('#4a3a1a'), 1, 1, 9);
  a.outline(9, hex('#0a0806'));
  // the desk, a CRT monitor, keyboard, piles of paper, a mug, a desk lamp
  const DESK = ramp('#160e08', '#22160c', '#2e1e12', '#3c2818', '#4c3420', '#5e422a');
  a.ellipse(194, 182, 76, 6, hex('#000000'), 0.4);
  a.rect(128, 124, 132, 6, (x, y) => shade(DESK, 0.6 + (y === 124 ? 0.3 : 0) + lit(x, y + 40) * 0.3 + (noise(x * 0.2, y * 4, 5, 61) - 0.5) * 0.2, x, y), 1, 10);
  a.rect(132, 130, 124, 46, (x, y) => shade(DESK, 0.32 + (noise(x * 0.25, y * 3, 5, 62) - 0.5) * 0.2 + lit(x, y + 20) * 0.25, x, y), 1, 10);
  a.rect(136, 134, 64, 42, hex('#0a0705'), 1, 10); // knee space
  for (let i = 0; i < 3; i++) {
    a.rect(206, 134 + i * 14, 46, 12, (x, y) => shade(DESK, 0.42 - (y - 134 - i * 14) / 40 + lit(x, y + 20) * 0.25, x, y), 1, 10);
    a.rect(224, 138 + i * 14, 10, 2, (x, y) => shade(METAL, 0.55, x, y), 1, 10);
  }
  a.rect(206, 162, 46, 1, hex('#0a0705'), 1, 10); // bottom drawer half open
  a.outline(10, hex('#060403'));
  const BEIGE = ramp('#2a2822', '#3a372e', '#4c483c', '#605a4a', '#76705c');
  a.poly([[152, 84], [192, 84], [196, 120], [148, 120]], (x, y) => shade(BEIGE, 0.45 + (x < 156 ? 0.2 : 0) - (y - 84) / 120, x, y), 1, 11);
  a.rect(156, 88, 32, 24, hex('#0a0c0e'), 1, 11);
  a.rect(158, 90, 28, 20, (x, y) => shade(ramp('#0c1014', '#141a20', '#1e262e'), 0.6 - Math.hypot(x - 168, y - 96) / 30, x, y), 1, 11);
  a.line(160, 92, 166, 92, hex('#4a5a6a'), 0.8, 11); a.line(160, 93, 163, 93, hex('#4a5a6a'), 0.6, 11); // reflection
  a.rect(164, 120, 16, 4, (x, y) => shade(BEIGE, 0.35, x, y), 1, 11);
  a.rect(148, 121, 50, 4, (x, y) => shade(BEIGE, 0.55 - (y - 121) * 0.1, x, y), 1, 11); // keyboard
  for (let x = 150; x < 196; x += 3) a.set(x, 122, hex('#2a2822'));
  a.outline(11, hex('#08080a'));
  for (let i = 0; i < 5; i++) a.rect(204 + i, 118 - i * 2, 22, 2, shade(ramp('#5a5c60', '#8a8c90', '#b8bab8'), 0.4 + (i % 2) * 0.3 + lit(214, 150) * 0.3, i, 0)); // pile of paper
  a.rect(206, 106, 22, 2, hex('#8a2a24')); // a red folder on top
  a.rect(236, 114, 8, 10, (x, y) => shade(ramp('#3a3a3c', '#5a5a5c', '#8a8a88'), 0.7 - (x - 236) / 12, x, y)); // mug
  a.rect(244, 116, 2, 5, hex('#3a3a3c'));
  a.rect(237, 115, 6, 1, hex('#1a0e08'));
  a.curve([[134, 123], [132, 106], [140, 96], [148, 100]], hex('#2a2c30'), 2); // desk lamp (off)
  a.poly([[144, 96], [154, 100], [150, 106], [142, 102]], hex('#3a3e44'));
  a.rect(128, 122, 12, 3, hex('#2a2c30'));
  // office chair pushed back from the desk
  const CH = ramp('#0e0e10', '#18181c', '#242428', '#303036');
  a.rect(278, 120, 26, 32, (x, y) => shade(CH, 0.5 - (y - 120) / 80 + (x < 282 ? 0.25 : 0) + lit(x, y + 30) * 0.4, x, y), 1, 12);
  a.rect(274, 152, 34, 7, (x, y) => shade(CH, 0.55 - (y - 152) / 12 + lit(x, y + 10) * 0.4, x, y), 1, 12);
  a.rect(289, 159, 4, 22, (x, y) => shade(METAL, 0.35, x, y), 1, 12);
  for (const [dx, dy] of [[-18, 8], [18, 8], [-8, 11], [10, 11]]) { a.line(291, 181, 291 + dx, 181 + dy, (x, y) => shade(METAL, 0.3, x, y), 1, 12); a.ellipse(291 + dx, 182 + dy, 2, 2, hex('#0a0a0c'), 1, 12); }
  a.outline(12, hex('#050506'));
}

const officeScene: HdScene = {
  background(g) { const a = new Art(W, H); office(a); a.draw(g); },
  anim(g, t) {
    // dust drifting in the moonlight that comes through the blinds
    for (let i = 0; i < 30; i++) {
      const k = (t * 0.035 + i * 0.0337) % 1;
      const y = 30 + k * 170;
      const x = 330 - (y - 30) * 0.55 + Math.sin(t * 0.6 + i * 2.3) * 22 - (i % 5) * 6;
      const tw = Math.sin(t * 2 + i) > 0.6;
      px(g, tw ? 'rgba(220,228,255,0.9)' : 'rgba(170,185,230,0.55)', Math.round(x), Math.round(y));
    }
    // the hanging lamp sways a little (its loose wire glints)
    if (Math.sin(t * 1.3) > 0.85) px(g, '#8a8e96', 213, 55, 1, 1);
  },
};

// ---------------------------------------------------------------- Stairs down to the basement
// Drawn with the near steps at the top and then shown upside down (`flipped`), like the classic scene.
const STEPS = 14;
const FAR = 204; // where the last step ends
const stepY = (i: number) => Math.round(FAR * (1 - (1 - i / STEPS) ** 1.8));
const stepAt = (y: number) => STEPS * (1 - (1 - Math.min(y, FAR - 0.01) / FAR) ** (1 / 1.8)); // fractional step index
const edgesAt = (y: number) => [52 + y * 0.5, 332 - y * 0.5];
function stairs(a: Art) {
  const CONC = ramp('#0c0c10', '#16161c', '#202028', '#2c2c36', '#3a3a46', '#4c4c5a', '#62626e');
  const BLOCK = ramp('#0e0f12', '#17191e', '#22252c', '#2e323a', '#3c414a', '#4c525c');
  const lit = (x: number, y: number) => Math.max(0, 1 - Math.hypot((x - 192) / 170, y / 130)); // Adriana's flashlight
  const greenAt = (y: number) => Math.max(0, (y - 150) / 66) ** 1.5; // the glow from below
  for (let y = 0; y < H; y++) {
    const [le, re] = edgesAt(Math.min(y, FAR));
    const s3 = stepAt(y);
    const i = Math.floor(s3);
    const y0 = stepY(i), y1 = stepY(i + 1);
    const f = (y - y0) / Math.max(1, y1 - y0);
    const dep = s3 / STEPS;
    for (let x = 0; x < W; x++) {
      let c: RGB;
      if (y >= FAR && x > le - 4 && x < re + 4) { // the dark doorway at the bottom
        c = shade(ramp('#010202', '#030806', '#06120a', '#0c2412'), 0.3 + (y - FAR) / 20 - Math.abs(x - 192) / 120, x, y);
      } else if (x >= le && x <= re) { // steps: tread (worn in the middle), nosing, riser
        const u = (x - le) / (re - le);
        const wear = Math.max(0, 1 - Math.abs(u - 0.5) * 3) * 0.12;
        const tex = (noise(u * 200, s3 * 40, 6, 41) - 0.5) * 0.22;
        const crack = Math.abs(noise(u * 300, s3 * 30, 9, 42) - 0.5) < 0.012;
        const base = 0.22 + lit(x, y) * 0.65 - dep * 0.22;
        let v: number;
        if (f < 0.12) v = base + 0.28; // worn nosing catching the light
        else if (f < 0.6) v = base + wear + tex;
        else v = base - 0.22 + tex * 0.6; // riser (in shadow)
        if (crack) v -= 0.2;
        c = shade(CONC, v, x, y);
        if (f < 0.12 && i < 6 && (Math.floor(u * 24) % 2 === 0)) c = shade(ramp('#3a3008', '#6a5610', '#9a7e1c', '#c8a42a'), base + 0.1, x, y); // faded yellow paint
        if (greenAt(y) > 0) c = mixGreen(c, greenAt(y) * 0.4);
      } else { // side walls of concrete blocks, a handrail on the left, pipes on the right
        const left = x < le;
        const ws = re - le;
        const h = (left ? le - x : x - re) / ws; // height on the wall (0 at the steps)
        const yy = y - (left ? 1 : 1) * 12 * Math.min(1, h * 1.6); // lines of equal depth slant toward the screen edge
        const sd = stepAt(Math.max(0, yy));
        const course = Math.floor(h / 0.09);
        const joint = sd * 0.8 + (course % 2) * 0.5;
        const mortar = (h / 0.09) % 1 < 0.13 || joint % 1 < 0.07;
        const damp = noise(h * 60, sd * 8, 5, 43) * Math.max(0, 1 - h * 2);
        let v = 0.18 + lit(x, y) * 0.55 - dep * 0.12 + (noise(h * 120, sd * 20, 3, 44) - 0.5) * 0.18 + (left ? 0.04 : -0.02);
        if (mortar) v -= 0.16;
        c = shade(BLOCK, v, x, y);
        if (damp > 0.6 && !mortar) c = mixGreen(c, 0.12);
        if (left && Math.abs(h - 0.3) < 0.016) { // handrail
          const k = (h - 0.3) / 0.016;
          c = shade(METAL, 0.25 + lit(x, y) * 0.6 - k * 0.3, x, y);
        } else if (left && Math.abs(h - 0.3 + 0.03) < 0.012 && Math.abs((sd % 2) - 1) < 0.08) c = shade(METAL, 0.2 + lit(x, y) * 0.4, x, y); // brackets
        if (!left) for (const [ph, pr, col] of [[0.34, 0.03, 0], [0.46, 0.02, 1]] as const) { // two pipes along the right wall
          if (Math.abs(h - ph) < pr) {
            const k = (h - ph) / pr;
            const rust = noise(sd * 30, h * 200, 4, 45 + col) > 0.62;
            c = rust ? shade(ramp('#1e0e06', '#3a1a0a', '#5a2a12'), 0.4 + lit(x, y) * 0.6 - k * 0.3, x, y) : shade(col ? ramp('#101418', '#1c242a', '#2c3a42', '#40525c') : ramp('#14181c', '#222a30', '#343e46', '#4a5660', '#66727c'), 0.25 + lit(x, y) * 0.5 - k * 0.35, x, y);
          }
          if (Math.abs(h - ph) < pr + 0.006 && Math.abs((sd * 1.3) % 1 - 0.5) < 0.04) c = shade(METAL, 0.15 + lit(x, y) * 0.3, x, y); // pipe clamps
        }
        if (greenAt(y) > 0) c = mixGreen(c, greenAt(y) * 0.35);
      }
      a.set(x, y, c);
    }
  }
  // the door frame at the bottom
  a.rect(146, FAR - 2, 92, 2, hex('#1a1e1c'));
  a.rect(146, FAR, 3, H - FAR, hex('#141816')); a.rect(235, FAR, 3, H - FAR, hex('#141816'));
}
function mixGreen(c: RGB, k: number): RGB {
  return [Math.round(c[0] * (1 - k) + 40 * k), Math.round(c[1] * (1 - k) + 120 * k), Math.round(c[2] * (1 - k) + 50 * k)];
}

const stairsScene: HdScene = {
  flipped: true,
  background(g) { const a = new Art(W, H); stairs(a); a.draw(g); },
  anim(g, t) {
    // the flashlight swaying at the top of the stairs
    const lx = 192 + Math.sin(t * 1.3) * 20;
    const lg = g.createRadialGradient(lx, 28, 4, lx, 28, 92);
    lg.addColorStop(0, 'rgba(255,245,210,0.22)');
    lg.addColorStop(1, 'rgba(255,245,210,0)');
    g.fillStyle = lg;
    g.fillRect(0, 0, W, 140);
    // green glow down below, breathing
    const v = 0.3 + 0.12 * Math.sin(t * 1.5);
    const vg = g.createRadialGradient(192, 212, 4, 192, 212, 60);
    vg.addColorStop(0, `rgba(120,220,80,${v})`);
    vg.addColorStop(1, 'rgba(120,220,80,0)');
    g.fillStyle = vg;
    g.fillRect(112, 150, 160, 66);
    // eyes blinking in the dark doorway
    if (Math.sin(t * 0.8) > 0.2 && Math.sin(t * 7) > -0.9) {
      for (const ex of [182, 198]) { px(g, '#ffd23a', ex, 209, 3, 2); px(g, '#ff6a2a', ex, 210, 3, 1); px(g, '#1a0800', ex + 1, 209, 1, 2); }
    }
  },
};

export const HD_SCENES: Record<string, HdScene> = {
  doctor: hospitalScene,
  office: officeScene,
  stairs: stairsScene,
};
