// Original game music, in "tracker" format.
// Each token takes one step (an eighth note by default): note (C4, F#3, Bb2), "-" sustains, "." rests.
// In the drum track: k = kick, s = snare, h = hi-hat, o = open hi-hat.

export interface Track { wave: OscillatorType | 'drums'; vol: number; notes: string }
export interface Song { bpm: number; div?: number; loop: boolean; tracks: Track[]; vol?: number }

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

const factorySong: Song = {
  bpm: 92, loop: true,
  tracks: [
    { wave: 'triangle', vol: 0.24, notes: 'D2 . D2 . D3 . D2 C3 | D2 . D2 . D3 . F2 E2 | D2 . D2 . D3 . D2 C3 | A1 . A1 . A2 . C#3 A2 | Bb1 . Bb1 . Bb2 . Bb1 A2 | Bb1 . Bb1 . Bb2 . C3 Bb2 | A1 . A1 . A2 . A1 G2 | A1 . A1 . A2 . C#3 E3' },
    { wave: 'square', vol: 0.045, notes: '. . . . . . . . | D5 - - - - - E5 F5 | E5 - - - C#5 - - - | . . . . . . . . | F5 - - - - - G5 A5 | G5 - - - F5 - E5 - | E5 - - - - - . . | C#5 - - - - - . .' },
    { wave: 'sine', vol: 0.05, notes: 'F4 - - - - - - - | F4 - - - - - - - | F4 - - - - - - - | E4 - - - - - - - | D4 - - - - - - - | D4 - - - - - - - | E4 - - - - - - - | E4 - - - - - - -' },
    { wave: 'drums', vol: 0.4, notes: 'k . . . s . . h | k . k . s . . .' },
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

const endingSong: Song = { ...titleSong, bpm: 92 };

export const SONGS = {
  title: titleSong, river: riverSong, factory: factorySong, battle: battleSong, boss: bossSong,
  chase: chaseSong, relief: reliefSong, victory: victorySong, ending: endingSong,
};
export type SongId = keyof typeof SONGS;
