import { describe, expect, it } from 'vitest';
import game from './index';
import { apply, finalStars, hint, isOut, moves, parseLot, range, roadClear, solve, starsFor, toRows, twoStarLimit } from './model';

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
    expect(() => parseLot(['RR...', 'AAAAA'])).toThrow();
  });

  it('a bus is 4 long and the red car road can be clear', () => {
    const b = parseLot(['......', 'BBBB..', 'RR....']);
    expect(b.lot.cars[1]).toMatchObject({ id: 'B', h: true, len: 4 });
    expect(roadClear(b.lot, b.start)).toBe(true);
    expect(roadClear(lot, start)).toBe(false);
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

  it('a hint on the way caps the stars at 2', () => {
    expect(finalStars(4, 4, false)).toBe(3);
    expect(finalStars(4, 4, true)).toBe(2);
    expect(finalStars(7, 4, true)).toBe(1);
  });
});

const chapterOf = (n: number) => game.stages.slice(n * 5, n * 5 + 5);
const lotOf = (s: (typeof game.stages)[number]) => parseLot(s.rows).lot;

describe('parking stages', () => {
  it('30 stages in 6 chapters of 5, unique ids and titles', () => {
    expect(game.stages).toHaveLength(30);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(6);
    for (const [n, c] of chapters.entries()) expect(chapterOf(n).every((s) => s.chapter === c)).toBe(true);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(30);
    expect(new Set(game.stages.map((s) => s.title)).size).toBe(30);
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
      // Before the last chapter the red car never has to go back and forth much.
      if (i < 25) expect(path.filter((m) => m.car === 0).length).toBeLessThanOrEqual(2);
    });
  }

  it('chapter 1 is tiny, chapter 2 is 5x5, then the full 6x6 lot', () => {
    expect(chapterOf(0).slice(0, 4).every((s) => lotOf(s).cars.length <= 4 && lotOf(s).w <= 5)).toBe(true);
    expect(chapterOf(1).every((s) => lotOf(s).w === 5 && lotOf(s).h === 5)).toBe(true);
    expect(game.stages.slice(10).every((s) => lotOf(s).w === 6 && lotOf(s).h === 6)).toBe(true);
  });

  it('every chapter brings something new: cones in chapter 3, a bus in every chapter 4 lot', () => {
    expect(game.stages.slice(0, 10).every((s) => lotOf(s).cones.length === 0)).toBe(true);
    expect(chapterOf(2).every((s) => lotOf(s).cones.length > 0)).toBe(true);
    expect(chapterOf(3).every((s) => lotOf(s).cars.some((c) => c.len === 4))).toBe(true);
    expect(game.stages.slice(0, 15).every((s) => lotOf(s).cars.every((c) => c.len < 4))).toBe(true);
  });

  it('difficulty grows gently: par never drops within a chapter, chapters step up, each chapter opens fuller', () => {
    for (let n = 0; n < 6; n++) {
      const pars = chapterOf(n).map((s) => s.par);
      expect(pars).toEqual([...pars].sort((a, b) => a - b));
      if (!n) continue;
      const prev = chapterOf(n - 1).map((s) => s.par);
      expect(Math.min(...pars)).toBeGreaterThanOrEqual(Math.min(...prev));
      expect(Math.max(...pars)).toBeGreaterThanOrEqual(Math.max(...prev));
      // No big jump: a chapter starts at most 3 moves above where the last one ended.
      expect(pars[0] - prev[4]).toBeLessThanOrEqual(3);
      // A new chapter never opens emptier-looking than the last one.
      expect(lotOf(chapterOf(n)[0]).cars.length).toBeGreaterThanOrEqual(lotOf(chapterOf(n - 1)[0]).cars.length);
      expect(lotOf(chapterOf(n)[0]).cars.length).toBeGreaterThanOrEqual(lotOf(chapterOf(n - 1)[4]).cars.length - 1);
    }
  });

  it('the first stages carry short tips; stage 1 shows the slide', () => {
    expect(game.stages[0].demo).toBe(true);
    for (const s of game.stages) if (s.tip) expect(s.tip.length).toBeLessThanOrEqual(18);
    expect(game.intro!.split('\n').length).toBeLessThanOrEqual(2);
  });
});
