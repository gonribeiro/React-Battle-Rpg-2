import { SONGS, type Instrument, type SongId, type Song, type Track } from './songs';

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
let musicVolume = readVolume('rbr2.vol.musica', 4);
let effectsVolume = readVolume('rbr2.vol2.efeitos', 2);
// Quadratic curve: the ear perceives volume logarithmically, so level 1 must be very quiet.
const curve = (v: number) => (v / 10) ** 2;
// Music (and ambience) gain at level 10. Raised from 0.75 to 1.5 (+6 dB) at the author's request: the music was too quiet.
const MUSIC_GAIN = 1.5;
const musicGain = () => curve(musicVolume) * MUSIC_GAIN;
const effectsGain = () => curve(effectsVolume) * 0.45; // effects slightly below the music at the same level

interface Playing { id: SongId | 'preview'; song: Song; gain: GainNode; toks: string[][]; step: number; next: number; outs: AudioNode[]; extra: AudioNode[] }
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
  if (wantedAmbience && ambience?.id !== wantedAmbience) playAmbience(wantedAmbience);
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
    const old = current;
    old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    setTimeout(() => { old.gain.disconnect(); old.extra.forEach((n) => n.disconnect()); }, 700);
    current = null;
  }
  if (!id) return;
  current = makePlaying(id, SONGS[id], musicBus, ctx.currentTime + 0.08);
}

/** Builds the nodes of a song: its gain, optional SNES-style echo and one (panned) output per track. */
function makePlaying(id: Playing['id'], song: Song, dest: AudioNode, at: number): Playing {
  const c = ctx!;
  const gain = c.createGain();
  gain.gain.value = song.vol ?? 1; // evens out "fuller" tracks
  gain.connect(dest);
  const extra: AudioNode[] = [];
  if (song.reverb) {
    // room reverb: convolution with a decaying-noise impulse (generated, no audio files)
    const conv = c.createConvolver();
    conv.buffer = impulse(c, song.reverb.seconds);
    const wet = c.createGain();
    wet.gain.value = song.reverb.wet;
    gain.connect(conv);
    conv.connect(wet).connect(dest);
    extra.push(conv, wet);
  }
  if (song.echo) {
    // echo: delay with filtered feedback (darker repeats), mixed back in
    const delay = c.createDelay(2);
    delay.delayTime.value = song.echo.time;
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2400;
    const fb = c.createGain();
    fb.gain.value = song.echo.feedback;
    const wet = c.createGain();
    wet.gain.value = song.echo.wet;
    gain.connect(delay);
    delay.connect(tone).connect(fb).connect(delay);
    tone.connect(wet).connect(dest);
    extra.push(delay, tone, fb, wet);
  }
  const outs = song.tracks.map((tr) => {
    if (!tr.pan) return gain;
    const p = c.createStereoPanner();
    p.pan.value = tr.pan;
    p.connect(gain);
    extra.push(p);
    return p;
  });
  return { id, song, gain, outs, extra, step: 0, next: at, toks: song.tracks.map((t) => t.notes.split(/\s+/).filter((x) => x && x !== '|')) };
}

/** Stereo impulse response of a room: noise decaying exponentially, slightly different per ear. */
const impulses = new WeakMap<BaseAudioContext, Map<number, AudioBuffer>>();
function impulse(c: BaseAudioContext, seconds: number): AudioBuffer {
  let byLen = impulses.get(c);
  if (!byLen) { byLen = new Map(); impulses.set(c, byLen); }
  const cached = byLen.get(seconds);
  if (cached) return cached;
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const k = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 3.2) * (i < c.sampleRate * 0.012 ? i / (c.sampleRate * 0.012) : 1);
    }
  }
  byLen.set(seconds, buf);
  return buf;
}

// ---------------------------------------------------------------- ambience (per map, under the music)
export type AmbienceId = 'river' | 'factory' | 'basement';
interface Ambience { id: AmbienceId; out: GainNode; nodes: AudioScheduledSourceNode[]; nextChirp: number }
let ambience: Ambience | null = null;
let wantedAmbience: AmbienceId | null = null;

/** Continuous background sounds of a place (river running, crickets); follows the music volume. */
export function playAmbience(id: AmbienceId | null) {
  wantedAmbience = id;
  if (!ctx || ambience?.id === id) return;
  if (ambience) {
    const old = ambience;
    old.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    setTimeout(() => { old.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); old.out.disconnect(); }, 2500);
    ambience = null;
  }
  if (id) ambience = buildAmbience(id, musicBus, ctx.currentTime);
}

function buildAmbience(id: AmbienceId, dest: AudioNode, at: number): Ambience {
  const c = ctx!;
  const out = c.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(1, at + 2);
  out.connect(dest);
  const nodes: AudioScheduledSourceNode[] = [];
  // river: a low rushing bed and a brighter trickle, each slowly swelling
  const layer = (type: BiquadFilterType, fq: number, q: number, vol: number, lfoHz: number, depth: number, pan: number) => {
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    src.playbackRate.value = 0.97 + Math.random() * 0.06;
    const f = c.createBiquadFilter();
    f.type = type; f.frequency.value = fq; f.Q.value = q;
    const g = c.createGain();
    g.gain.value = vol;
    const lfo = c.createOscillator();
    lfo.frequency.value = lfoHz;
    const lg = c.createGain();
    lg.gain.value = depth;
    lfo.connect(lg).connect(g.gain);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    src.connect(f).connect(g).connect(p).connect(out);
    src.start(at); lfo.start(at);
    nodes.push(src, lfo);
  };
  if (id === 'river') {
    layer('bandpass', 420, 0.7, 0.32, 0.11, 0.1, -0.25);
    layer('bandpass', 900, 1.1, 0.14, 0.23, 0.06, 0.3);
    layer('highpass', 3800, 0.5, 0.025, 0.37, 0.015, 0);
  } else if (id === 'factory') {
    // the machines' low hum (two slightly detuned tones) and the air in the ventilation
    for (const [f, pan] of [[55, -0.3], [55.6, 0.3], [110.4, 0]] as const) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 160;
      const g = c.createGain();
      g.gain.value = f > 100 ? 0.035 : 0.06;
      const p = c.createStereoPanner();
      p.pan.value = pan;
      o.connect(lp).connect(g).connect(p).connect(out);
      o.start(at);
      nodes.push(o);
    }
    layer('bandpass', 260, 1.4, 0.07, 0.07, 0.03, 0.4);
  } else if (id === 'basement') {
    // a deep rumble from the building and the low gurgle of the sludge
    layer('lowpass', 90, 0.7, 0.22, 0.05, 0.08, 0);
    layer('bandpass', 180, 3, 0.05, 0.4, 0.03, -0.3);
  }
  return { id, out, nodes, nextChirp: at + 1.2 };
}

/** Crickets: short trains of high chirps from random sides, scheduled ahead like the music. */
function scheduleAmbience(a: Ambience, until: number) {
  const c = ctx!;
  if (a.id === 'basement') {
    // drops falling into puddles (with a little echo) and the sludge bubbling
    while (a.nextChirp < until) {
      const t = a.nextChirp;
      const p = c.createStereoPanner();
      p.pan.value = Math.random() * 1.8 - 0.9;
      p.connect(a.out);
      const bubble = Math.random() < 0.35;
      for (const [delay, vol] of bubble ? [[0, 1]] : [[0, 1], [0.18, 0.35], [0.36, 0.12]]) {
        const o = c.createOscillator();
        o.type = 'sine';
        const s = t + delay;
        if (bubble) { o.frequency.setValueAtTime(140 + Math.random() * 60, s); o.frequency.exponentialRampToValueAtTime(70, s + 0.18); }
        else { o.frequency.setValueAtTime(1500 + Math.random() * 600, s); o.frequency.exponentialRampToValueAtTime(450, s + 0.08); }
        const g = c.createGain();
        g.gain.setValueAtTime((bubble ? 0.05 : 0.03) * vol, s);
        g.gain.exponentialRampToValueAtTime(0.0001, s + (bubble ? 0.22 : 0.11));
        o.connect(g).connect(p);
        o.start(s); o.stop(s + 0.25);
      }
      a.nextChirp = t + 0.6 + Math.random() * 2;
    }
    return;
  }
  if (a.id === 'factory') {
    // now and then: a metal creak somewhere in the building, or a drop falling from the ceiling
    while (a.nextChirp < until) {
      const t = a.nextChirp;
      const p = c.createStereoPanner();
      p.pan.value = Math.random() * 1.6 - 0.8;
      p.connect(a.out);
      if (Math.random() < 0.45) {
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(180 + Math.random() * 120, t);
        o.frequency.linearRampToValueAtTime(120 + Math.random() * 60, t + 0.5);
        const bp = c.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 6;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.03, t + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        o.connect(bp).connect(g).connect(p);
        o.start(t); o.stop(t + 0.65);
      } else {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(1400 + Math.random() * 500, t);
        o.frequency.exponentialRampToValueAtTime(500, t + 0.09);
        const g = c.createGain();
        g.gain.setValueAtTime(0.03, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        o.connect(g).connect(p);
        o.start(t); o.stop(t + 0.14);
      }
      a.nextChirp = t + 2 + Math.random() * 5;
    }
    return;
  }
  if (a.id !== 'river') return;
  while (a.nextChirp < until) {
    const t = a.nextChirp;
    const fq = 4100 + Math.random() * 700;
    const p = c.createStereoPanner();
    p.pan.value = Math.random() * 1.6 - 0.8;
    p.connect(a.out);
    const pulses = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = fq;
      const g = c.createGain();
      const s = t + i * 0.045;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(0.012, s + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.03);
      o.connect(g).connect(p);
      o.start(s); o.stop(s + 0.04);
    }
    a.nextChirp = t + 0.35 + Math.random() * 1.4;
  }
}

function tick() {
  if (!ctx) return;
  if (ambience) scheduleAmbience(ambience, ctx.currentTime + 0.3);
  if (!current) return;
  if (!schedule(current, ctx.currentTime + 0.15) && current) current = null;
}

/** Schedules the song's notes up to `until` (seconds). Returns false when a non-looping song has ended. */
function schedule(c: Playing, until: number): boolean {
  const stepDur = 60 / c.song.bpm / (c.song.div ?? 2);
  const maxLen = Math.max(...c.toks.map((t) => t.length));
  while (c.next < until) {
    if (!c.song.loop && c.step >= maxLen) return false;
    c.song.tracks.forEach((tr, i) => {
      const toks = c.toks[i];
      if (!toks.length) return;
      if (!c.song.loop && c.step >= toks.length) return;
      const idx = c.step % toks.length;
      const tok = toks[idx];
      if (tok === '.' || tok === '-') return;
      if (tr.wave === 'drums') { drum(tok, c.next, c.outs[i], tr.vol); return; }
      let len = 1;
      while (idx + len < toks.length && toks[idx + len] === '-') len++;
      const f = freq(tok);
      if (f) voice(f, c.next, len * stepDur, tr, c.outs[i]);
    });
    c.step++;
    c.next += stepDur;
  }
  return true;
}

function voice(f: number, t: number, dur: number, tr: Track, dest: AudioNode) {
  if (tr.instr) instrument(f, t, dur, tr.instr, tr.vol, dest);
  else tone(f, t, dur, tr.wave as OscillatorType, tr.vol, dest);
}

/** 16-bit style voices: layered/detuned oscillators, filters, vibrato and soft envelopes. */
function instrument(f: number, t: number, dur: number, kind: Instrument, vol: number, dest: AudioNode) {
  if (!ctx) return;
  const c = ctx;
  const out = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.connect(out).connect(dest);
  const osc = (type: OscillatorType, mul: number, detune = 0) => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    const g = c.createGain();
    g.gain.value = mul;
    o.connect(g).connect(lp);
    return o;
  };
  let oscs: OscillatorNode[] = [];
  let end = t + dur;
  const g = out.gain;
  g.setValueAtTime(0.0001, t);
  if (kind === 'flute') {
    oscs = [osc('sine', 1), osc('triangle', 0.35)];
    lp.frequency.value = 3200;
    // vibrato that fades in, like a real flute
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.2;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, dur));
    lfo.connect(depth);
    oscs.forEach((o) => depth.connect(o.frequency));
    lfo.start(t); lfo.stop(end + 0.3);
    g.linearRampToValueAtTime(vol, t + 0.05);
    g.setTargetAtTime(vol * 0.85, t + 0.06, 0.2);
    g.setTargetAtTime(0.0001, end - 0.02, 0.09);
    end += 0.3;
  } else if (kind === 'strings') {
    oscs = [osc('sawtooth', 0.6, -7), osc('sawtooth', 0.6, 7)];
    lp.frequency.value = 1400;
    lp.Q.value = 0.6;
    g.linearRampToValueAtTime(vol, t + 0.2);
    g.setTargetAtTime(0.0001, end - 0.05, 0.18);
    end += 0.6;
  } else if (kind === 'bass') {
    oscs = [osc('triangle', 1), osc('sine', 0.7)];
    lp.frequency.value = 900;
    g.linearRampToValueAtTime(vol, t + 0.012);
    g.setTargetAtTime(vol * 0.7, t + 0.03, 0.15);
    g.setTargetAtTime(0.0001, end - 0.02, 0.05);
    end += 0.25;
  } else if (kind === 'brass') { // synth brass for battle leads: bright attack that mellows, a little vibrato
    oscs = [osc('sawtooth', 0.55, -5), osc('sawtooth', 0.55, 5), osc('square', 0.25)];
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.exponentialRampToValueAtTime(3400, t + 0.04);
    lp.frequency.exponentialRampToValueAtTime(1700, t + 0.25);
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.8;
    const depth = c.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(f * 0.004, t + Math.min(0.3, dur));
    lfo.connect(depth);
    oscs.forEach((o) => depth.connect(o.frequency));
    lfo.start(t); lfo.stop(end + 0.2);
    g.linearRampToValueAtTime(vol, t + 0.015);
    g.setTargetAtTime(vol * 0.75, t + 0.03, 0.12);
    g.setTargetAtTime(0.0001, end - 0.02, 0.06);
    end += 0.2;
  } else { // harp: plucked, the filter closes as it rings
    oscs = [osc('triangle', 1), osc('square', 0.22)];
    lp.frequency.setValueAtTime(3800, t);
    lp.frequency.exponentialRampToValueAtTime(800, t + 0.35);
    g.linearRampToValueAtTime(vol, t + 0.004);
    g.exponentialRampToValueAtTime(0.0001, t + Math.max(0.5, Math.min(1.2, dur + 0.4)));
    end = t + 1.3;
  }
  oscs.forEach((o) => { o.start(t); o.stop(end); });
}

/**
 * Renders a song to an audio buffer (offline, faster than real time), to listen to/compare arrangements.
 * Dev only: temporarily points the synth at an offline context.
 */
export async function renderSong(song: Song, seconds: number, withAmbience?: AmbienceId): Promise<AudioBuffer> {
  const off = new OfflineAudioContext(2, Math.ceil(44100 * seconds), 44100);
  const saved = { ctx, noiseBuf };
  ctx = off as unknown as AudioContext;
  noiseBuf = off.createBuffer(1, off.sampleRate, off.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  try {
    const bus = off.createGain();
    bus.gain.value = 0.6 * curve(4) * MUSIC_GAIN; // same as the game at the default music volume (4)
    bus.connect(off.destination);
    schedule(makePlaying('preview', song, bus, 0.05), seconds);
    if (withAmbience) scheduleAmbience(buildAmbience(withAmbience, bus, 0), seconds);
  } finally {
    ctx = saved.ctx;
    noiseBuf = saved.noiseBuf;
  }
  return off.startRendering();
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
