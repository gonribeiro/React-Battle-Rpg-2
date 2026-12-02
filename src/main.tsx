import { createRoot } from 'react-dom/client';
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/vt323/400.css';
import '@fontsource/press-start-2p/400.css';
import './styles.css';
import App from './App';
import { game, makeMon } from './game/state';
import { d, run } from './game/director';
import * as audio from './game/audio';
import { currentSong, outputLevel, playMusic, renderSong, setMusicVolume, setEffectsVolume, sfx } from './game/audio';
import { CLASSIC_SONGS, SONGS } from './game/songs';
import * as S from './game/story';
import { SPECIES } from './game/data';

if (import.meta.env.DEV) Object.assign(window, { __rbr: { game, d, run, makeMon, S, currentSong, outputLevel, playMusic, setMusicVolume, setEffectsVolume, sfx, audio, SPECIES, SONGS, CLASSIC_SONGS, renderSong } });

createRoot(document.getElementById('root')!).render(<App />);
