// Original game music, in "tracker" format.
// Each token takes one step (an eighth note by default): note (C4, F#3, Bb2), "-" sustains, "." rests.
// In the drum track: k = kick, s = snare, h = hi-hat, o = open hi-hat.

/** 16-bit style voices (softer, SNES-like); without it a track uses the plain chiptune `wave`. */
export type Instrument = 'flute' | 'strings' | 'bass' | 'harp' | 'brass';
export interface Track {
  wave: OscillatorType | 'drums'; vol: number; notes: string;
  instr?: Instrument;
  /** Stereo position, -1 (left) to 1 (right). */
  pan?: number;
}
export interface Song {
  bpm: number; div?: number; loop: boolean; tracks: Track[]; vol?: number;
  /** SNES-style echo: delay in seconds, feedback and wet level (0–1). */
  echo?: { time: number; feedback: number; wet: number };
  /** Room reverb: tail length in seconds and wet level (0–1). */
  reverb?: { seconds: number; wet: number };
}

const titleSong: Song = {
  bpm: 112, loop: true,
  tracks: [
    { wave: 'square', vol: 0.07, notes: 'E5 - G5 - C6 - B5 A5 | G5 - - - D5 - - - | E5 - A5 - C6 - B5 C6 | A5 - - - F5 - G5 - | E5 - G5 - C6 - D6 E6 | D6 - B5 - G5 - A5 B5 | C6 - A5 - F5 - G5 A5 | G5 - - - - - . .' },
    { wave: 'triangle', vol: 0.22, notes: 'C3 . C3 G2 C3 . G2 . | G2 . G2 D3 G2 . D3 . | A2 . A2 E3 A2 . E3 . | F2 . F2 C3 F2 . C3 . | C3 . C3 G2 C3 . G2 . | G2 . G2 D3 G2 . D3 . | F2 . F2 C3 F2 . C3 . | G2 . G2 D3 G2 . B2 .' },
    { wave: 'square', vol: 0.025, notes: 'C4 E4 G4 E4 C4 E4 G4 E4 | B3 D4 G4 D4 B3 D4 G4 D4 | A3 C4 E4 C4 A3 C4 E4 C4 | A3 C4 F4 C4 A3 C4 F4 C4 | C4 E4 G4 E4 C4 E4 G4 E4 | B3 D4 G4 D4 B3 D4 G4 D4 | A3 C4 F4 C4 A3 C4 F4 C4 | B3 D4 G4 D4 B3 D4 G4 D4' },
    { wave: 'drums', vol: 0.5, notes: 'k . h . s . h . | k . h k s . h h' },
  ],
};

const riverSong: Song = {
  bpm: 76, loop: true,
  tracks: [
    { wave: 'triangle', vol: 0.2, notes: 'A4 - - - C5 - E5 - | F5 - - - E5 - C5 - | D5 - - - B4 - G4 - | G#4 - - - - - . . | A4 - C5 - E5 - A5 - | G5 - F5 - E5 - C5 - | D5 - F5 - A5 - G5 - | E5 - - - - - . .' },
    { wave: 'triangle', vol: 0.2, notes: 'A2 - - - E3 - - - | F2 - - - C3 - - - | G2 - - - D3 - - - | E2 - - - B2 - - - | A2 - - - E3 - - - | F2 - - - C3 - - - | D2 - - - A2 - - - | E2 - - - G#2 - - -' },
    { wave: 'square', vol: 0.02, notes: 'A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 | G3 B3 D4 B3 G3 B3 D4 B3 | E3 G#3 B3 G#3 E3 G#3 B3 G#3 | A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 | D3 F3 A3 F3 D3 F3 A3 F3 | E3 G#3 B3 G#3 E3 G#3 B3 G#3' },
  ],
};

// Enhanced 16-bit riverbank song: same notes as `riverSong`, with 16-bit style voices, stereo, echo and reverb
// (see renderSong in audio.ts to compare both).
const river16: Song = {
  bpm: 76, loop: true, vol: 0.58, // evened out to the same loudness as riverSong
  echo: { time: 0.395, feedback: 0.28, wet: 0.22 }, // echo of 3 eighth notes, like the SNES echo
  reverb: { seconds: 2.6, wet: 0.35 }, // night air over the river
  tracks: [
    { ...riverSong.tracks[0], instr: 'flute', vol: 0.15, pan: -0.15 },
    { ...riverSong.tracks[1], instr: 'bass', vol: 0.2 },
    { ...riverSong.tracks[2], instr: 'harp', vol: 0.06, pan: 0.35 },
    // soft string pad holding the chords (Am F G E Am F Dm E)
    { wave: 'sawtooth', instr: 'strings', vol: 0.035, pan: -0.3, notes: 'E4 - - - - - - - | C4 - - - - - - - | D4 - - - - - - - | B3 - - - - - - - | E4 - - - - - - - | C4 - - - - - - - | D4 - - - - - - - | B3 - - - - - - -' },
  ],
};
const factorySong: Song = {
  bpm: 92, loop: true,
  tracks: [
    { wave: 'triangle', vol: 0.24, notes: 'D2 . D2 . D3 . D2 C3 | D2 . D2 . D3 . F2 E2 | D2 . D2 . D3 . D2 C3 | A1 . A1 . A2 . C#3 A2 | Bb1 . Bb1 . Bb2 . Bb1 A2 | Bb1 . Bb1 . Bb2 . C3 Bb2 | A1 . A1 . A2 . A1 G2 | A1 . A1 . A2 . C#3 E3' },
    { wave: 'square', vol: 0.045, notes: '. . . . . . . . | D5 - - - - - E5 F5 | E5 - - - C#5 - - - | . . . . . . . . | F5 - - - - - G5 A5 | G5 - - - F5 - E5 - | E5 - - - - - . . | C#5 - - - - - . .' },
    { wave: 'sine', vol: 0.05, notes: 'F4 - - - - - - - | F4 - - - - - - - | F4 - - - - - - - | E4 - - - - - - - | D4 - - - - - - - | D4 - - - - - - - | E4 - - - - - - - | E4 - - - - - - -' },
    { wave: 'drums', vol: 0.4, notes: 'k . . . s . . h | k . k . s . . .' },
  ],
};

// Enhanced 16-bit factory song: same notes as `factorySong`; eerie flute lead, strings pad, deep bass and
// the reverb of a big empty hall.
const factory16: Song = {
  bpm: 92, loop: true, vol: 0.48, // evened out to the same loudness as factorySong
  reverb: { seconds: 3.4, wet: 0.42 },
  tracks: [
    { ...factorySong.tracks[0], instr: 'bass', vol: 0.24 },
    { ...factorySong.tracks[1], instr: 'flute', vol: 0.12, pan: 0.2 },
    { ...factorySong.tracks[2], wave: 'sawtooth', instr: 'strings', vol: 0.05, pan: -0.25 },
    { ...factorySong.tracks[3], vol: 0.34 },
  ],
};

const battleSong: Song = {
  vol: 0.62,
  bpm: 152, loop: true,
  tracks: [
    { wave: 'square', vol: 0.07, notes: 'A4 - C5 - E5 - A5 - | G5 F5 E5 - C5 - A4 - | B4 - D5 - G5 - F5 E5 | E5 - - - A4 - B4 C5 | D5 - F5 - A5 - G5 F5 | E5 - C5 - A4 - C5 E5 | F5 - E5 - D5 - C5 B4 | G#4 - B4 - E5 - - -' },
    { wave: 'triangle', vol: 0.24, notes: 'A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | G2 G3 G2 G3 G2 G3 G2 G3 | A2 A3 A2 A3 A2 A3 G2 G3 | D2 D3 D2 D3 D2 D3 D2 D3 | A2 A3 A2 A3 A2 A3 A2 A3 | F2 F3 F2 F3 F2 F3 F2 F3 | E2 E3 E2 E3 E2 E3 E2 E3' },
    { wave: 'sawtooth', vol: 0.022, notes: 'C5 - - - - - - - | A4 - - - - - - - | B4 - - - - - - - | C5 - - - - - - - | F4 - - - - - - - | E4 - - - - - - - | A4 - - - - - - - | B4 - - - - - - -' },
    { wave: 'drums', vol: 0.5, notes: 'k h s h k k s h' },
  ],
};

const bossSong: Song = {
  vol: 0.62,
  bpm: 164, loop: true,
  tracks: [
    { wave: 'square', vol: 0.07, notes: 'E5 - B4 - E5 - G5 - | F#5 - E5 - C5 - E5 - | D5 - A4 - D5 - F#5 - | D#5 - - - B4 - - - | G5 - F#5 - E5 - B4 - | C5 - E5 - G5 - C6 - | B5 - A5 - F#5 - D5 - | D#5 - F#5 - B5 - - -' },
    { wave: 'triangle', vol: 0.25, notes: 'E2 E2 E3 E2 E2 E2 D3 E3 | C2 C2 C3 C2 C2 C2 B2 C3 | D2 D2 D3 D2 D2 D2 C3 D3 | B1 B1 B2 B1 B1 B1 A2 B2' },
    { wave: 'sawtooth', vol: 0.028, notes: 'G4 - - - - - - - | G4 - - - - - - - | F#4 - - - - - - - | F#4 - - - - - - -' },
    { wave: 'drums', vol: 0.55, notes: 'k h s h k k s h | k h s h k s s s' },
  ],
};

// Basement chase: a FEAR song. Low drone, bass crawling in semitones,
// dissonant high notes (tritone) and a heartbeat in the background.
const chaseSong: Song = {
  vol: 0.7,
  bpm: 150, loop: true,
  tracks: [
    { wave: 'sawtooth', vol: 0.05, notes: 'D2 - - - - - - - | D2 - - - - - - - | G#1 - - - - - - - | D2 - - - - - - -' },
    { wave: 'triangle', vol: 0.24, notes: 'D3 . Eb3 . D3 . Eb3 . | D3 . Eb3 . D3 . E3 . | D3 . Eb3 . D3 . Eb3 . | G#2 . A2 . G#2 . A2 .' },
    { wave: 'sine', vol: 0.07, notes: 'A5 - - - Bb5 - - - | A5 - - - - - - - | G#5 - - - A5 - - - | Bb5 - - - - - - -' },
    { wave: 'square', vol: 0.04, notes: '. . . . . . G#5 . | . . . . . . . . | . . . . A5 . . G#5 | . . . . . . D6 .' },
    { wave: 'drums', vol: 0.5, notes: 'k . k . . . . . | k . k . . . . o' },
  ],
};

// Relief after the danger (endings): calm, in a major key, warm and hopeful.
const reliefSong: Song = {
  bpm: 84, loop: true,
  tracks: [
    { wave: 'triangle', vol: 0.2, notes: 'E5 - - - G5 - - - | F5 - E5 - D5 - - - | C5 - - - E5 - G5 - | A5 - - - - - - - | F5 - - - A5 - - - | G5 - F5 - E5 - - - | D5 - - - E5 - F5 - | E5 - - - - - . .' },
    { wave: 'triangle', vol: 0.18, notes: 'C3 - - - G3 - - - | G2 - - - D3 - - - | A2 - - - E3 - - - | F2 - - - C3 - - - | F2 - - - C3 - - - | C3 - - - G3 - - - | G2 - - - D3 - - - | C3 - - - G2 - - -' },
    { wave: 'sine', vol: 0.05, notes: 'C4 E4 G4 E4 C4 E4 G4 E4 | B3 D4 G4 D4 B3 D4 G4 D4 | A3 C4 E4 C4 A3 C4 E4 C4 | A3 C4 F4 C4 A3 C4 F4 C4 | A3 C4 F4 C4 A3 C4 F4 C4 | C4 E4 G4 E4 C4 E4 G4 E4 | B3 D4 G4 D4 B3 D4 G4 D4 | C4 E4 G4 E4 C4 . . .' },
  ],
};

const victorySong: Song = {
  bpm: 150, loop: false,
  tracks: [
    { wave: 'square', vol: 0.08, notes: 'E5 G5 C6 - G5 - E5 G5 | A5 - F5 - B5 - - - | C6 - - - - - . .' },
    { wave: 'triangle', vol: 0.24, notes: 'C3 . . . E3 . . . | F3 . . . G3 . . . | C3 - - - - - . .' },
    { wave: 'square', vol: 0.03, notes: 'G4 - - - C5 - - - | C5 - - - D5 - - - | E5 - - - - - . .' },
  ],
};

// ---------------------------------------------------------------- enhanced 16-bit versions (same notes)
// Each one keeps the notes of the classic song and changes only the voices, stereo, echo and reverb; `vol` is
// evened out to the classic song's loudness (measured with renderSong).
const title16: Song = {
  bpm: 112, loop: true, vol: 0.49,
  echo: { time: 0.536, feedback: 0.22, wet: 0.16 },
  reverb: { seconds: 2, wet: 0.26 },
  tracks: [
    { ...titleSong.tracks[0], instr: 'flute', vol: 0.15, pan: -0.1 },
    { ...titleSong.tracks[0], instr: 'harp', vol: 0.05, pan: 0.3 }, // the melody plucked too, for sparkle
    { ...titleSong.tracks[1], instr: 'bass', vol: 0.22 },
    { ...titleSong.tracks[2], instr: 'harp', vol: 0.05, pan: 0.35 },
    { wave: 'sawtooth', instr: 'strings', vol: 0.03, pan: -0.3, notes: 'E4 - - - - - - - | D4 - - - - - - - | C4 - - - - - - - | C4 - - - - - - - | E4 - - - - - - - | D4 - - - - - - - | C4 - - - - - - - | D4 - - - - - - -' },
    { ...titleSong.tracks[3], vol: 0.4 },
  ],
};
const endingSong: Song = { ...title16, bpm: 92, echo: { time: 0.652, feedback: 0.22, wet: 0.16 } };

const battle16: Song = {
  bpm: 152, loop: true, vol: 0.31,
  reverb: { seconds: 1.2, wet: 0.2 },
  tracks: [
    { ...battleSong.tracks[0], instr: 'brass', vol: 0.1 },
    { ...battleSong.tracks[1], instr: 'bass', vol: 0.26 },
    { ...battleSong.tracks[2], instr: 'strings', vol: 0.04, pan: -0.35 },
    { ...battleSong.tracks[2], instr: 'strings', vol: 0.03, pan: 0.35 },
    { ...battleSong.tracks[3] },
  ],
};

const boss16: Song = {
  bpm: 164, loop: true, vol: 0.3,
  reverb: { seconds: 1.6, wet: 0.25 },
  tracks: [
    { ...bossSong.tracks[0], instr: 'brass', vol: 0.1 },
    { ...bossSong.tracks[1], instr: 'bass', vol: 0.27 },
    { ...bossSong.tracks[2], instr: 'strings', vol: 0.05, pan: -0.3 },
    { ...bossSong.tracks[0], instr: 'harp', vol: 0.03, pan: 0.4 },
    { ...bossSong.tracks[3] },
  ],
};

const chase16: Song = {
  bpm: 150, loop: true, vol: 0.34,
  echo: { time: 0.4, feedback: 0.35, wet: 0.24 },
  reverb: { seconds: 3.2, wet: 0.45 },
  tracks: [
    { ...chaseSong.tracks[0], instr: 'strings', vol: 0.07 },
    { ...chaseSong.tracks[1], instr: 'bass', vol: 0.26 },
    { ...chaseSong.tracks[2], instr: 'flute', vol: 0.06, pan: 0.4 },
    { ...chaseSong.tracks[3], instr: 'harp', vol: 0.06, pan: -0.4 },
    { ...chaseSong.tracks[4] },
  ],
};

const relief16: Song = {
  bpm: 84, loop: true, vol: 0.58,
  echo: { time: 0.357, feedback: 0.25, wet: 0.18 },
  reverb: { seconds: 2.6, wet: 0.33 },
  tracks: [
    { ...reliefSong.tracks[0], instr: 'flute', vol: 0.15, pan: -0.1 },
    { ...reliefSong.tracks[1], instr: 'bass', vol: 0.18 },
    { ...reliefSong.tracks[2], instr: 'harp', vol: 0.07, pan: 0.35 },
    { wave: 'sawtooth', instr: 'strings', vol: 0.03, pan: -0.3, notes: 'E4 - - - - - - - | D4 - - - - - - - | C4 - - - - - - - | C4 - - - - - - - | C4 - - - - - - - | E4 - - - - - - - | D4 - - - - - - - | E4 - - - - - - -' },
  ],
};

const victory16: Song = {
  bpm: 150, loop: false, vol: 0.58,
  reverb: { seconds: 1.4, wet: 0.25 },
  tracks: [
    { ...victorySong.tracks[0], instr: 'brass', vol: 0.11 },
    { ...victorySong.tracks[1], instr: 'bass', vol: 0.24 },
    { ...victorySong.tracks[2], instr: 'brass', vol: 0.04, pan: 0.3 },
    { ...victorySong.tracks[0], instr: 'harp', vol: 0.04, pan: -0.3 },
  ],
};

export const SONGS = {
  title: title16, river: river16, factory: factory16, battle: battle16, boss: boss16,
  chase: chase16, relief: relief16, victory: victory16, ending: endingSong,
};
export type SongId = keyof typeof SONGS;

/** Classic 8-bit versions of songs that were enhanced (dev comparison only). */
export const CLASSIC_SONGS: Record<SongId, Song> = {
  title: titleSong, river: riverSong, factory: factorySong, battle: battleSong, boss: bossSong,
  chase: chaseSong, relief: reliefSong, victory: victorySong, ending: { ...titleSong, bpm: 92 },
};
