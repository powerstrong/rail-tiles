import { describe, expect, it } from 'vitest';
import game from './index';
import { hint, solved, start, starsFor, tap } from './model';

describe('lab2 example game', () => {
  it('every stage is solvable at par for three stars', () => {
    for (const stage of game.stages) {
      let s = start(stage.size);
      for (let i = 0; i < stage.size * stage.size; i++) s = tap(s, hint(s));
      expect(solved(s)).toBe(true);
      expect(starsFor(s)).toBe(3);
    }
  });

  it('extra taps cost stars', () => {
    let s = start(2);
    s = tap(tap(s, 0), 0);
    for (let i = 0; i < 4; i++) s = tap(s, i);
    expect(solved(s)).toBe(true);
    expect(starsFor(s)).toBe(2);
    s = tap(tap(tap(s, 0), 0), 0);
    s = tap(s, 0);
    expect(starsFor(s)).toBe(1);
  });
});
