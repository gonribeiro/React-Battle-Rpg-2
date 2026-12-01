// Runs before every unit test file: clean storage and a fresh game.
import { beforeEach } from 'vitest';
import { game } from '../../src/game/state';
import { d } from '../../src/game/director';

// story pauses (d.wait) are instant in tests
d.wait = async () => {};

beforeEach(() => {
  localStorage.clear();
  game.newGame();
  game.busy = 0;
});
