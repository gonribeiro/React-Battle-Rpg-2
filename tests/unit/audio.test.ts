// Sound settings: raising a volume turns the sound back on; lowering keeps it muted.
import { beforeEach, describe, expect, it } from 'vitest';
import { getVolumes, isMuted, setEffectsVolume, setMusicVolume, setMuted } from '../../src/game/audio';

beforeEach(() => { setMusicVolume(2); setEffectsVolume(2); setMuted(false); });

describe('mute and volumes', () => {
  it('raising the music volume unmutes', () => {
    setMuted(true);
    setMusicVolume(getVolumes().music + 1);
    expect(isMuted()).toBe(false);
  });

  it('raising the effects volume unmutes', () => {
    setMuted(true);
    setEffectsVolume(getVolumes().effects + 1);
    expect(isMuted()).toBe(false);
  });

  it('lowering a volume keeps it muted', () => {
    setMuted(true);
    setMusicVolume(getVolumes().music - 1);
    setEffectsVolume(getVolumes().effects - 1);
    expect(isMuted()).toBe(true);
  });

  it('pressing ▶ at the maximum (no change) keeps it muted', () => {
    setMusicVolume(10);
    setMuted(true);
    setMusicVolume(11);
    expect(getVolumes().music).toBe(10);
    expect(isMuted()).toBe(true);
  });

  it('mute and volumes are remembered', () => {
    setMusicVolume(5);
    setMuted(true);
    expect(localStorage.getItem('rbr2.mute')).toBe('1');
    expect(localStorage.getItem('rbr2.vol.musica')).toBe('5');
  });
});
