// Google session kept in the tab: valid until about a minute before the token expires.
import { describe, expect, it } from 'vitest';
import { currentSession, isCancel } from '../../src/game/ranking';

const put = (expiresIn: number) => sessionStorage.setItem('rbr2.google', JSON.stringify({ token: 't', expiresAt: Date.now() + expiresIn, name: 'Ana' }));

describe('Google session', () => {
  it('valid while the token has more than a minute left', () => {
    put(30 * 60_000);
    expect(currentSession()?.name).toBe('Ana');
  });
  it('expired (or about to) → must sign in again', () => {
    put(30_000);
    expect(currentSession()).toBeNull();
    sessionStorage.clear();
    expect(currentSession()).toBeNull();
    sessionStorage.setItem('rbr2.google', '{broken');
    expect(currentSession()).toBeNull();
  });
  it('closing the Google popup is not an error', () => {
    expect(isCancel(new Error('popup_closed'))).toBe(true);
    expect(isCancel(new Error('submit 500'))).toBe(false);
  });
});
