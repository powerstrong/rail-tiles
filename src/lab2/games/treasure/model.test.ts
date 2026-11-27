import { describe, expect, it } from 'vitest';
import game from './index';
import { crabsLeft, dig, fresh, hint, neighbours, numbers, type PlayState, type Puzzle, solve, starsFor, toggleFlag, won } from './model';

describe('treasure: stages', () => {
  it('has 15 stages in 3 chapters of 5, sizes 5x5 up to 8x8', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
    for (const s of game.stages) {
      expect(s.w).toBeGreaterThanOrEqual(5);
      expect(s.h).toBeGreaterThanOrEqual(5);
      expect(s.w).toBeLessThanOrEqual(8);
      expect(s.h).toBeLessThanOrEqual(8);
    }
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(15);
    // Chapter 1 teaches with tips on the smallest boards; boards and crabs never shrink later.
    for (const s of game.stages.slice(0, 5)) expect(s.tip).toBeTruthy();
    for (let i = 1; i < game.stages.length; i++) {
      expect(game.stages[i].w * game.stages[i].h).toBeGreaterThanOrEqual(game.stages[i - 1].w * game.stages[i - 1].h);
      expect(game.stages[i].crabs.length).toBeGreaterThanOrEqual(game.stages[i - 1].crabs.length);
    }
  });

  for (const s of game.stages) {
    it(`${s.id} ${s.w}x${s.h} (${s.crabs.length} crabs) is solvable from the X without guessing`, () => {
      const nums = numbers(s);
      // The X is safe and opens an area (a 0 square), and crabs are distinct and on the board.
      expect(nums[s.start]).toBe(0);
      expect(new Set(s.crabs).size).toBe(s.crabs.length);
      for (const c of s.crabs) expect(c >= 0 && c < s.w * s.h).toBe(true);
      const rep = solve(s, s.level);
      expect(rep.solved).toBe(true);
      expect(rep.firstOpen).toBeGreaterThan(1);
      expect(rep.firstOpen).toBeLessThan(s.w * s.h - s.crabs.length - 2);
      // Chapter 1's first four need only one number at a time; level-2 boards really need the pair rule.
      if (s.level === 2) expect(solve(s, 1).solved).toBe(false);
    });

    it(`${s.id}: following hints alone clears it with no pinch`, () => {
      let st = fresh(s);
      for (let guard = 0; guard < 500 && !won(s, st); guard++) {
        const h = hint(s, st)!;
        expect(h).not.toBeNull();
        if (h.kind === 'start' || h.kind === 'safe') {
          const r = dig(s, st, h.cell);
          expect(r.result).not.toBe('crab');
          st = r.state;
        } else if (h.kind === 'crab') {
          expect(s.crabs).toContain(h.cell);
          st = toggleFlag(st, h.cell);
        } else throw new Error('unexpected wrong flag');
      }
      expect(won(s, st)).toBe(true);
    });
  }
});

describe('treasure: rules', () => {
  const p: Puzzle = { w: 5, h: 5, crabs: [0, 4], start: 12 };

  it('counts the crabs around each square', () => {
    const n = numbers(p);
    expect(n[0]).toBe(-1);
    expect(n[1]).toBe(1);
    expect(n[12]).toBe(0);
    expect(neighbours(5, 5, 0).sort()).toEqual([1, 5, 6]);
    expect(neighbours(5, 5, 12)).toHaveLength(8);
  });

  it('a 0 opens its whole area; a crab pinches but the crab counts as found', () => {
    let s: PlayState = fresh(p);
    const first = dig(p, s, 12);
    expect(first.result).toBe('area');
    s = first.state;
    expect(s.dug[1]).toBe(true);
    expect(s.dug[0]).toBe(false);
    const ouch = dig(p, s, 0);
    expect(ouch.result).toBe('crab');
    expect(crabsLeft(p, ouch.state)).toBe(1);
    expect(dig(p, ouch.state, 0).result).toBe('none');
  });

  it('flags block digging and can be lifted', () => {
    let s = toggleFlag(fresh(p), 3);
    expect(dig(p, s, 3).result).toBe('none');
    expect(crabsLeft(p, s)).toBe(1);
    s = toggleFlag(s, 3);
    expect(s.flags[3]).toBe(false);
  });

  it('hint first asks to dig the X, then points out a wrong flag', () => {
    expect(hint(p, fresh(p))).toEqual({ kind: 'start', cell: 12 });
    let s = dig(p, fresh(p), 12).state;
    s = toggleFlag(s, 1);
    // 1 was dug by the flood, so the flag cannot go there; use a still-buried safe square instead.
    expect(s.flags[1]).toBe(false);
  });

  it('won when every safe square is dug, whatever the flags', () => {
    let s = dig(p, fresh(p), 12).state;
    expect(won(p, s)).toBe(true);
    s = fresh(p);
    expect(won(p, s)).toBe(false);
  });

  it('stars: 3 clean, 2 after one slip, 1 after more', () => {
    expect(starsFor(0)).toBe(3);
    expect(starsFor(1)).toBe(2);
    expect(starsFor(2)).toBe(1);
    expect(starsFor(5)).toBe(1);
  });

  it('a wrong flag is the first thing the hint fixes', () => {
    const s0 = game.stages[3];
    let s = dig(s0, fresh(s0), s0.start).state;
    const safeBuried = s.dug.findIndex((d, i) => !d && !s0.crabs.includes(i));
    s = toggleFlag(s, safeBuried);
    expect(hint(s0, s)).toEqual({ kind: 'wrongFlag', cell: safeBuried });
  });
});
