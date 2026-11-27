import { describe, expect, it } from 'vitest';
import game from './index';
import { apply, hint, isOut, moves, parseLot, range, solve, starsFor, toRows, twoStarLimit } from './model';

describe('parking rules', () => {
  const { lot, start } = parseLot(['.....', 'RR.A.', '...A.', '..CC.']);

  it('parses cars, sizes and orientation', () => {
    expect(lot.w).toBe(5);
    expect(lot.h).toBe(4);
    expect(lot.cars.map((c) => [c.id, c.h, c.len, c.fixed])).toEqual([['R', true, 2, 1], ['A', false, 2, 3], ['C', true, 2, 3]]);
    expect(start).toEqual([0, 1, 2]);
    expect(toRows(lot, start)).toEqual(['.....', 'RR.A.', '...A.', '..CC.']);
  });

  it('cars slide only along their length and stop at cars and walls', () => {
    expect(range(lot, start, 0)).toEqual([0, 1]);
    expect(range(lot, start, 1)).toEqual([0, 1]); // C blocks the way down
    expect(range(lot, start, 2)).toEqual([0, 3]);
    expect(moves(lot, start)).toHaveLength(1 + 1 + 3);
  });

  it('rejects bad lots', () => {
    expect(() => parseLot(['..', '..'])).toThrow();
    expect(() => parseLot(['R.', 'R.'])).toThrow();
    expect(() => parseLot(['RRAA', 'A...'])).toThrow();
  });

  it('solves with the fewest slides and the hint is a first step of it', () => {
    const path = solve(lot, start)!;
    expect(path).toHaveLength(3);
    let p = start;
    for (const m of path) p = apply(p, m);
    expect(isOut(lot, p)).toBe(true);
    const h = hint(lot, start)!;
    expect(solve(lot, apply(start, h))).toHaveLength(2);
  });

  it('a red car walled in for good has no answer', () => {
    const stuck = parseLot(['..A', 'RRA', '..A']);
    expect(solve(stuck.lot, stuck.start)).toBeNull();
  });

  it('stars: par = 3, a few extra = 2, more = 1', () => {
    expect(starsFor(4, 4)).toBe(3);
    expect(starsFor(6, 4)).toBe(2);
    expect(starsFor(7, 4)).toBe(1);
    expect(twoStarLimit(10)).toBe(15);
    expect(starsFor(15, 10)).toBe(2);
    expect(starsFor(16, 10)).toBe(1);
  });
});

describe('parking stages', () => {
  it('15 stages in 3 chapters of 5', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(15);
  });

  for (const [i, s] of game.stages.entries()) {
    it(`${i + 1}. ${s.title}: solvable, par is the true fewest moves`, () => {
      const { lot, start } = parseLot(s.rows);
      expect(isOut(lot, start)).toBe(false);
      const path = solve(lot, start)!;
      expect(path).not.toBeNull();
      expect(path.length).toBe(s.par);
      // Following hints from the start reaches the exit in exactly par moves.
      let p = start;
      for (let k = 0; k < s.par; k++) p = apply(p, hint(lot, p)!);
      expect(isOut(lot, p)).toBe(true);
    });
  }

  it('chapter 1 is tiny and teaches one idea at a time; later chapters use the full 6x6 lot', () => {
    const sizes = game.stages.map((s) => parseLot(s.rows).lot);
    expect(sizes.slice(0, 4).every((l) => l.cars.length <= 4 && l.w <= 5)).toBe(true);
    expect(sizes.slice(5).every((l) => l.w === 6 && l.h === 6)).toBe(true);
  });

  it('difficulty grows: par never drops within a chapter and chapter 3 is the hardest', () => {
    for (const c of new Set(game.stages.map((s) => s.chapter))) {
      const pars = game.stages.filter((s) => s.chapter === c).map((s) => s.par);
      expect(pars).toEqual([...pars].sort((a, b) => a - b));
    }
    const ch = (n: number) => game.stages.slice(n * 5, n * 5 + 5).map((s) => s.par);
    expect(Math.min(...ch(1))).toBeGreaterThanOrEqual(Math.max(...ch(0)));
    expect(Math.min(...ch(2))).toBeGreaterThan(Math.max(...ch(1)));
  });
});
