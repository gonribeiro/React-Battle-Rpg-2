import type { Dir } from './state';

export type Btn = Dir | 'a' | 'b' | 'start';

const KEYMAP: Record<string, Btn> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyZ: 'a', Enter: 'a', Space: 'a', KeyJ: 'a',
  KeyX: 'b', Backspace: 'b', KeyK: 'b', ShiftLeft: 'b', ShiftRight: 'b',
  Escape: 'start', KeyC: 'start', KeyP: 'start',
};

type Handler = (b: Btn) => void;
const handlers: Handler[] = [];

export const held = { dirs: [] as Dir[], b: false };

export function heldDir(): Dir | null {
  return held.dirs[held.dirs.length - 1] ?? null;
}

/** Pushes a button handler. Only the topmost one receives input. */
export function pushHandler(fn: Handler) {
  handlers.push(fn);
  return () => {
    const i = handlers.lastIndexOf(fn);
    if (i >= 0) handlers.splice(i, 1);
  };
}

export const isTop = (fn: Handler) => handlers[handlers.length - 1] === fn;

export function press(b: Btn) {
  const h = handlers[handlers.length - 1];
  if (h) h(b);
}

const isDir = (b: Btn): b is Dir => b === 'up' || b === 'down' || b === 'left' || b === 'right';

export function hold(b: Btn, down: boolean) {
  if (isDir(b)) {
    held.dirs = held.dirs.filter((d) => d !== b);
    if (down) held.dirs.push(b);
  } else if (b === 'b') {
    held.b = down;
  }
}

let installed = false;
const extra = new Set<(e: KeyboardEvent) => void>();
export function onRawKey(fn: (e: KeyboardEvent) => void) { extra.add(fn); return () => { extra.delete(fn); }; }

export function installKeyboard() {
  if (installed) return;
  installed = true;
  window.addEventListener('keydown', (e) => {
    extra.forEach((f) => f(e));
    const b = KEYMAP[e.code];
    if (!b) return;
    e.preventDefault();
    if (e.repeat) {
      if (isDir(b)) press(b);
      return;
    }
    hold(b, true);
    press(b);
  });
  window.addEventListener('keyup', (e) => {
    const b = KEYMAP[e.code];
    if (b) hold(b, false);
  });
  window.addEventListener('blur', () => { held.dirs = []; held.b = false; });
}

/** true on phones/tablets (touch screen as the main input). */
export const TOUCH = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
