import { describe, expect, it } from 'vitest';
import game from './index';
import { allSolutions, bestSolution, hint, litCount, parOf, parseRows, reach, solved, start, starsFor, tap, tapsLeft, toRows } from './model';

describe('lights rules', () => {
  it('a tap flips itself and its 4 neighbours, skipping rocks and edges', () => {
    const { board } = parseRows(['...', '.x.', '...']);
    expect(reach(board, 1).sort()).toEqual([0, 1, 2]);
    expect(reach(board, 0).sort()).toEqual([0, 1, 3]);
    expect(reach(board, 4)).toEqual([]);
    const s = tap(start(['...', '...', '...']), 4);
    expect(toRows(s.board, s.on)).toEqual(['.#.', '###', '.#.']);
  });

  it('tapping twice undoes a tap', () => {
    const a = start(['#.#', '...', '.#.']);
    expect(tap(tap(a, 3), 3).on).toEqual(a.on);
  });

  it('solver finds every solution of a board with a null space (4x4 has 16)', () => {
    const { board, on } = parseRows(['....', '....', '....', '....']);
    expect(allSolutions(board, on)).toHaveLength(16);
    expect(bestSolution(board, on)).toEqual([]);
  });

  it('reports unsolvable boards', () => {
    // 4x4 with a single corner on is not in the column space of the 4x4 toggle matrix.
    expect(parOf(['#...', '....', '....', '....'])).toBe(-1);
  });

  it('stars: par = 3, par + 2 = 2, more = 1', () => {
    expect(starsFor(4, 4)).toBe(3);
    expect(starsFor(6, 4)).toBe(2);
    expect(starsFor(7, 4)).toBe(1);
  });
});

describe('lights stages', () => {
  it('has 15 stages in 3 chapters of 5', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
  });

  for (const stage of game.stages)
    it(`${stage.id} ${stage.title}: solvable, par is the true minimum, hints reach 3 stars`, () => {
      const s0 = start(stage.rows);
      expect(litCount(s0)).toBeGreaterThan(0);
      expect(parOf(stage.rows)).toBe(stage.par);
      // Following the hint every time solves the stage in exactly par taps.
      let s = s0;
      for (let k = 0; k < stage.par; k++) {
        const i = hint(s);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(s.board.cells[i]).toBe(true);
        s = tap(s, i);
        expect(tapsLeft(s)).toBe(stage.par - k - 1);
      }
      expect(solved(s)).toBe(true);
      expect(starsFor(s.taps, stage.par)).toBe(3);
    });

  it('boards grow: sizes never shrink much and par never drops within a chapter', () => {
    const area = (rows: readonly string[]) => rows.length * rows[0].length;
    for (let k = 1; k < game.stages.length; k++) {
      const a = game.stages[k - 1];
      const b = game.stages[k];
      if (a.chapter === b.chapter) expect(b.par).toBeGreaterThanOrEqual(a.par);
      expect(area(b.rows)).toBeGreaterThanOrEqual(area(a.rows) - 4);
    }
    expect(game.stages[0].rows).toEqual(['###']);
    expect(game.stages.slice(-5).every((s) => s.rows.length === 5 && s.rows[0].length === 5)).toBe(true);
  });

  it('a wrong tap and its fix still earns 2 stars', () => {
    const stage = game.stages[4];
    let s = start(stage.rows);
    const wrong = s.board.cells.findIndex((_, i) => !bestSolution(s.board, s.on)!.includes(i));
    s = tap(tap(s, wrong), wrong);
    while (!solved(s)) s = tap(s, hint(s));
    expect(starsFor(s.taps, stage.par)).toBe(2);
  });
});
