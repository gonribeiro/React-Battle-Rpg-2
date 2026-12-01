import { useEffect, useRef } from 'react';
import { SCENES, CH, CW, type Scene } from '../game/scenes';
import { BACKGROUNDS, FH, FW, PH, PLATFORMS, PW } from '../game/backgrounds';

/** Draws a pixel-art scene on a canvas, with light animation (~12 frames/s). */
function PixelCanvas({ scene, w, h, className }: { scene?: Scene; w: number; h: number; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!scene || !cv) return;
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d')!;
    const background = document.createElement('canvas');
    background.width = w;
    background.height = h;
    const fg = background.getContext('2d')!;
    if (scene.flipped) fg.setTransform(1, 0, 0, -1, 0, h);
    scene.background(fg);
    let raf = 0;
    let lastDraw = -1000;
    const drawFrame = (nowMs: number) => {
      raf = requestAnimationFrame(drawFrame);
      if (nowMs - lastDraw < 80) return;
      lastDraw = nowMs;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(background, 0, 0);
      if (scene.flipped) g.setTransform(1, 0, 0, -1, 0, h);
      scene.anim?.(g, nowMs / 1000);
    };
    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [scene, w, h]);
  return <canvas ref={ref} className={className} />;
}

/** Story scene (shown along with the dialogue). */
export default function SceneView({ id }: { id: string }) {
  return <PixelCanvas scene={SCENES[id]} w={CW} h={CH} className="dlg-scene" />;
}

/** Battle background, according to the area. */
export function BattleBackground({ id }: { id: string }) {
  return <PixelCanvas scene={BACKGROUNDS[id] ?? BACKGROUNDS.river} w={FW} h={FH} className="b-bg" />;
}

/** Pixel-art platform under a monster, matching the battle background. */
export function BattlePlatform({ id }: { id: string }) {
  return <PixelCanvas scene={PLATFORMS[id] ?? PLATFORMS.river} w={PW} h={PH} className="b-plat" />;
}
