import { SONGS, type SongId, type Song } from './songs';

const IDX: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function freq(tok: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(tok);
  if (!m) return 0;
  const n = IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const midi = (Number(m[3]) + 1) * 12 + n;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

let ctx: AudioContext | null = null;
let master!: GainNode;
let musicBus!: GainNode;
let sfxBus!: GainNode;
let noiseBuf!: AudioBuffer;
let analyser!: AnalyserNode;
let muted = localStorage.getItem('rbr2.mute') === '1';
const readVolume = (k: string, fallback: number) => {
  const v = Number(localStorage.getItem(k));
  return localStorage.getItem(k) !== null && Number.isFinite(v) ? Math.max(0, Math.min(10, v)) : fallback;
};
let musicVolume = readVolume('rbr2.vol.musica', 2);
let effectsVolume = readVolume('rbr2.vol2.efeitos', 2);
// Quadratic curve: the ear perceives volume logarithmically, so level 1 must be very quiet.
const curve = (v: number) => (v / 10) ** 2;
const musicGain = () => curve(musicVolume) * 0.75;
const effectsGain = () => curve(effectsVolume) * 0.45; // effects slightly below the music at the same level

interface Playing { id: SongId; song: Song; gain: GainNode; toks: string[][]; step: number; next: number }
let current: Playing | null = null;
let wanted: SongId | null = null;

function init(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.6;
  analyser = ctx.createAnalyser();
  analyser.fftSize = 2048;
  master.connect(analyser);
  analyser.connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = musicGain();
  musicBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = effectsGain();
  sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  window.setInterval(tick, 25);
  return ctx;
}

/** Must be called from a user gesture (click/key). */
export function unlockAudio() {
  const c = init();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  if (wanted && current?.id !== wanted) start(wanted);
}

const audioListeners = new Set<() => void>();
/** Notifies when sound/volume change (to update the sound icon). */
export function onAudioChange(fn: () => void) { audioListeners.add(fn); return () => { audioListeners.delete(fn); }; }

export function isMuted() { return muted; }
export function setMuted(v: boolean) {
  muted = v;
  audioListeners.forEach((f) => f());
  localStorage.setItem('rbr2.mute', v ? '1' : '0');
  if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.6, ctx.currentTime, 0.05);
}

/** Volumes from 0 to 10. */
export const getVolumes = () => ({ music: musicVolume, effects: effectsVolume });
/** Raising a volume turns the sound back on; lowering it keeps it muted if it already was. */
function unmuteIfRaised(before: number, after: number) {
  if (after > before && muted) setMuted(false);
}
export function setMusicVolume(v: number) {
  const before = musicVolume;
  musicVolume = Math.max(0, Math.min(10, Math.round(v)));
  localStorage.setItem('rbr2.vol.musica', String(musicVolume));
  if (ctx) musicBus.gain.setTargetAtTime(musicGain(), ctx.currentTime, 0.05);
  unmuteIfRaised(before, musicVolume);
}
export function setEffectsVolume(v: number) {
  const before = effectsVolume;
  effectsVolume = Math.max(0, Math.min(10, Math.round(v)));
  localStorage.setItem('rbr2.vol2.efeitos', String(effectsVolume));
  if (ctx) sfxBus.gain.setTargetAtTime(effectsGain(), ctx.currentTime, 0.05);
  unmuteIfRaised(before, effectsVolume);
}

export function playMusic(id: SongId | null) {
  wanted = id;
  if (!ctx) return;
  if (current?.id === id) return;
  start(id);
}

export const currentSong = () => current?.id ?? null;

function start(id: SongId | null) {
  if (!ctx) return;
  if (current) {
    const g = current.gain;
    g.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    setTimeout(() => g.disconnect(), 700);
    current = null;
  }
  if (!id) return;
  const song = SONGS[id];
  const gain = ctx.createGain();
  gain.gain.value = song.vol ?? 1; // evens out "fuller" tracks
  gain.connect(musicBus);
  current = {
    id, song, gain, step: 0, next: ctx.currentTime + 0.08,
    toks: song.tracks.map((t) => t.notes.split(/\s+/).filter((x) => x && x !== '|')),
  };
}

function tick() {
  if (!ctx || !current) return;
  const c = current;
  const stepDur = 60 / c.song.bpm / (c.song.div ?? 2);
  const maxLen = Math.max(...c.toks.map((t) => t.length));
  while (c.next < ctx.currentTime + 0.15) {
    if (!c.song.loop && c.step >= maxLen) {
      if (current === c) current = null;
      return;
    }
    c.song.tracks.forEach((tr, i) => {
      const toks = c.toks[i];
      if (!toks.length) return;
      if (!c.song.loop && c.step >= toks.length) return;
      const idx = c.step % toks.length;
      const tok = toks[idx];
      if (tok === '.' || tok === '-') return;
      if (tr.wave === 'drums') { drum(tok, c.next, c.gain, tr.vol); return; }
      let len = 1;
      while (idx + len < toks.length && toks[idx + len] === '-') len++;
      const f = freq(tok);
      if (f) tone(f, c.next, len * stepDur, tr.wave, tr.vol, c.gain);
    });
    c.step++;
    c.next += stepDur;
  }
}

function tone(f: number, t: number, dur: number, wave: OscillatorType, vol: number, dest: AudioNode, slideTo?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = wave;
  o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.008);
  g.gain.setTargetAtTime(vol * 0.65, t + 0.02, 0.08);
  g.gain.setTargetAtTime(0.0001, t + dur * 0.9, 0.025);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.2);
}

function noise(t: number, dur: number, vol: number, dest: AudioNode, type: BiquadFilterType, fq: number, fqEnd?: number) {
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(fq, t);
  if (fqEnd) f.frequency.exponentialRampToValueAtTime(fqEnd, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(dest);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

function drum(kind: string, t: number, dest: AudioNode, vol: number) {
  if (!ctx) return;
  if (kind === 'k') {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol * 0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.2);
  } else if (kind === 's') {
    noise(t, 0.13, vol * 0.4, dest, 'bandpass', 1800);
  } else if (kind === 'h') {
    noise(t, 0.035, vol * 0.18, dest, 'highpass', 7000);
  } else if (kind === 'o') {
    noise(t, 0.16, vol * 0.16, dest, 'highpass', 6000);
  }
}

type Sfx =
  | 'blip' | 'confirm' | 'cancel' | 'hit' | 'crit' | 'heal' | 'buff' | 'debuff' | 'poison' | 'faint'
  | 'encounter' | 'levelup' | 'door' | 'bump' | 'roar' | 'explosion' | 'item' | 'miss' | 'evolve' | 'save'
  | 'swing' | 'block' | 'run' | 'start' | 'alert' | 'growl' | 'cracking' | 'collapse';

export function sfx(name: Sfx) {
  const c = init();
  if (!c) return;
  // first tap: the browser is still unlocking audio; play as soon as it's unlocked
  if (c.state !== 'running') { void c.resume().then(() => { if (c.state === 'running') sfx(name); }); return; }
  const t = c.currentTime + 0.01;
  const D = sfxBus;
  switch (name) {
    case 'blip': tone(880, t, 0.05, 'square', 0.36, D); break;
    case 'confirm': tone(660, t, 0.05, 'square', 0.36, D); tone(990, t + 0.05, 0.08, 'square', 0.36, D); break;
    case 'cancel': tone(440, t, 0.05, 'square', 0.34, D); tone(330, t + 0.05, 0.08, 'square', 0.34, D); break;
    case 'swing': noise(t, 0.12, 0.25, D, 'bandpass', 3000, 800); break;
    case 'hit': noise(t, 0.16, 0.5, D, 'lowpass', 2400, 300); tone(320, t, 0.15, 'square', 0.1, D, 70); break;
    case 'crit':
      noise(t, 0.3, 0.45, D, 'lowpass', 4000, 200); tone(500, t, 0.25, 'sawtooth', 0.08, D, 60);
      tone(1400, t + 0.02, 0.08, 'square', 0.04, D); break;
    case 'block': tone(1200, t, 0.06, 'square', 0.06, D); tone(900, t + 0.04, 0.1, 'triangle', 0.1, D); break;
    case 'miss': tone(800, t, 0.15, 'sine', 0.1, D, 300); break;
    case 'heal': [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.14, 'triangle', 0.1, D)); break;
    case 'item': [784, 988, 1175].forEach((f, i) => tone(f, t + i * 0.06, 0.1, 'square', 0.06, D)); break;
    case 'buff': tone(300, t, 0.3, 'square', 0.06, D, 1000); break;
    case 'debuff': tone(900, t, 0.3, 'square', 0.06, D, 200); break;
    case 'poison': for (let i = 0; i < 5; i++) tone(i % 2 ? 260 : 200, t + i * 0.06, 0.06, 'sawtooth', 0.05, D); break;
    case 'faint': tone(600, t, 0.7, 'triangle', 0.12, D, 50); break;
    case 'encounter':
      for (let i = 0; i < 8; i++) tone(i % 2 ? 1200 : 600, t + i * 0.05, 0.05, 'square', 0.06, D);
      tone(200, t + 0.4, 0.35, 'sawtooth', 0.06, D, 1600); break;
    case 'levelup': [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.09, 0.13, 'square', 0.08, D)); break;
    case 'evolve': for (let i = 0; i < 12; i++) tone(300 + i * 80, t + i * 0.08, 0.1, 'square', 0.05, D); break;
    case 'door': noise(t, 0.12, 0.3, D, 'lowpass', 700); tone(140, t, 0.08, 'square', 0.05, D); break;
    case 'bump': tone(110, t, 0.06, 'square', 0.26, D); break;
    case 'alert': tone(1175, t, 0.07, 'square', 0.22, D); tone(988, t + 0.11, 0.09, 'square', 0.22, D); break;
    case 'growl': tone(95, t, 0.6, 'sawtooth', 0.22, D, 55); tone(101, t, 0.6, 'sawtooth', 0.14, D, 60); noise(t, 0.6, 0.25, D, 'lowpass', 500, 120); break;
    case 'cracking': {
      // ceiling giving way: dry cracks getting faster and a low rumble underneath (~2.5 s)
      tone(55, t, 2.6, 'sawtooth', 0.1, D, 38);
      noise(t, 2.6, 0.12, D, 'lowpass', 220, 120);
      let at = 0;
      for (let i = 0; i < 16; i++) {
        at += 0.32 * Math.pow(0.86, i);
        noise(t + at, 0.05 + Math.random() * 0.05, 0.35 + i * 0.02, D, 'bandpass', 1800 + Math.random() * 2500);
        if (i % 3 === 0) tone(140 + Math.random() * 80, t + at, 0.08, 'square', 0.06, D, 60);
      }
      break;
    }
    case 'collapse': {
      // crash of the roof collapsing + debris falling and bouncing
      noise(t, 1.6, 0.9, D, 'lowpass', 2500, 50);
      tone(70, t, 1.2, 'sine', 0.3, D, 28);
      for (let i = 0; i < 22; i++) {
        const q = t + 0.15 + Math.random() * 1.6;
        noise(q, 0.04 + Math.random() * 0.08, 0.2 + Math.random() * 0.25, D, 'bandpass', 900 + Math.random() * 3500);
      }
      break;
    }
    case 'start': [523, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, i === 2 ? 0.22 : 0.08, 'square', 0.3, D)); break;
    case 'run': noise(t, 0.3, 0.3, D, 'highpass', 1500, 6000); break;
    case 'roar':
      tone(220, t, 1.2, 'sawtooth', 0.12, D, 60); tone(233, t, 1.2, 'sawtooth', 0.08, D, 70);
      noise(t, 1.2, 0.2, D, 'lowpass', 900, 200); break;
    case 'explosion': noise(t, 1.2, 0.3, D, 'lowpass', 3000, 60); tone(90, t, 0.8, 'sine', 0.15, D, 30); break;
    case 'save': [659, 880, 1319].forEach((f, i) => tone(f, t + i * 0.08, 0.12, 'triangle', 0.09, D)); break;
  }
}

/** RMS level of the output (used only to calibrate the mix). */
export function outputLevel(): number {
  if (!ctx) return 0;
  const buf = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(buf);
  let total = 0;
  for (const v of buf) total += v * v;
  return Math.sqrt(total / buf.length);
}
