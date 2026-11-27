import { describe, expect, it } from 'vitest';
import game from './index';
import { candidates, conflicts, countSolutions, difficulty, hintFor, logicSolve, parseGrid, place, shapeOf, solve, starsFor, startPlay, toggleMark, units } from './model';

describe('animalsudoku stages', () => {
  it('has 15 stages in 3 chapters of 5', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
  });

  for (const st of game.stages) {
    it(`${st.id} ${st.title}: valid, one answer, solvable by looking only`, () => {
      const s = shapeOf(st.n);
      expect(st.puzzle).toHaveLength(st.n * st.n);
      expect(st.animals).toHaveLength(st.n);
      expect(new Set(st.animals).size).toBe(st.n);
      const g = parseGrid(st.puzzle);
      expect(g.every((v) => v >= -1 && v < st.n)).toBe(true);
      expect(conflicts(s, g).size).toBe(0);
      expect(countSolutions(s, g, 2)).toBe(1);
      const logic = logicSolve(s, g);
      expect(logic).not.toBeNull();
      expect(logic!.grid).toEqual(solve(s, g));
    });
  }

  it('gets harder: blanks never drop within a board size and the first stages need no hidden steps', () => {
    const blanks = game.stages.map((st) => [...st.puzzle].filter((c) => c === '.').length);
    for (let i = 1; i < blanks.length; i++) if (game.stages[i].n === game.stages[i - 1].n) expect(blanks[i]).toBeGreaterThanOrEqual(blanks[i - 1]);
    for (const st of game.stages.slice(0, 4)) {
      const steps = logicSolve(shapeOf(st.n), parseGrid(st.puzzle))!.steps;
      expect(steps.every((x) => x.kind === 'last')).toBe(true);
    }
    const six = game.stages.filter((st) => st.n === 6).map((st) => difficulty(shapeOf(6), parseGrid(st.puzzle)));
    for (let i = 1; i < six.length; i++) expect(six[i]).toBeGreaterThanOrEqual(six[i - 1]);
  });

  it('teaching stages 2 and 3 really need the column / the room', () => {
    // stage 2: every blank's row has 2 blanks, its column only 1
    const s4 = shapeOf(4);
    const g2 = parseGrid(game.stages[1].puzzle);
    for (const u of units(s4)) {
      const e = u.cells.filter((i) => g2[i] < 0).length;
      if (u.kind === 'col' && e) expect(e).toBe(1);
      if (u.kind === 'row' && e) expect(e).toBe(2);
    }
    const g3 = parseGrid(game.stages[2].puzzle);
    for (const u of units(s4)) {
      const e = u.cells.filter((i) => g3[i] < 0).length;
      if (u.kind === 'box') expect(e).toBe(1);
      else if (e) expect(e).toBe(2);
    }
  });

  it('every stage clears with three stars when played by the hint alone without mistakes (hint count excluded)', () => {
    for (const st of game.stages) {
      const s = shapeOf(st.n);
      const answer = solve(s, parseGrid(st.puzzle))!;
      let p = startPlay(st.n, st.puzzle);
      for (let k = 0; k < st.n * st.n; k++) {
        const h = hintFor(p, answer);
        if (!h) break;
        expect(h.type).toBe('step');
        if (h.type === 'step') p = place(p, h.step.cell, h.step.animal, answer);
      }
      expect(p.grid).toEqual(answer);
      expect(starsFor(p)).toBe(3);
    }
  });
});

describe('animalsudoku rules', () => {
  const s = shapeOf(6);
  it('boxes are 2 rows by 3 columns on 6x6', () => {
    const box0 = units(s).find((u) => u.kind === 'box' && u.index === 0)!;
    expect(box0.cells).toEqual([0, 1, 2, 6, 7, 8]);
    const box1 = units(s).find((u) => u.kind === 'box' && u.index === 1)!;
    expect(box1.cells).toEqual([3, 4, 5, 9, 10, 11]);
  });

  it('candidates and conflicts', () => {
    const g = parseGrid('123..4122.4343.1');
    expect(candidates(shapeOf(4), g, 3)).toEqual([3]);
    g[3] = 0;
    expect([...conflicts(shapeOf(4), g)].sort((a, b) => a - b)).toEqual([0, 3, 6, 15]);
  });

  it('a puzzle with two answers is caught', () => {
    expect(countSolutions(shapeOf(4), parseGrid('................'), 2)).toBe(2);
  });

  it('place: mistakes count, same animal again empties, givens are fixed, marks leave peers', () => {
    const st = game.stages[0];
    const answer = solve(shapeOf(4), parseGrid(st.puzzle))!;
    let p = startPlay(4, st.puzzle);
    expect(place(p, 0, 3, answer)).toBe(p);
    p = toggleMark(p, 4, 0);
    p = toggleMark(p, 4, 1);
    expect(p.marks[4]).toBe(0b11);
    p = place(p, 3, 0, answer); // wrong (answer is animal 3)
    expect(p.mistakes).toBe(1);
    expect(p.marks[4]).toBe(0b11); // cell 4 is not a peer of cell 3
    expect(hintFor(p, answer)).toEqual({ type: 'wrong', cell: 3 });
    p = place(p, 3, 0, answer);
    expect(p.grid[3]).toBe(-1);
    p = place(p, 3, 3, answer);
    expect(p.grid[3]).toBe(3);
    expect(p.mistakes).toBe(1);
    p = toggleMark(p, 7, 1); // peer of nothing placed yet
    p = place(p, 4, 0, answer);
    expect(p.marks[4]).toBe(0);
  });

  it('stars: 3 for at most one slip or hint, 2 up to three, else 1', () => {
    expect(starsFor({ mistakes: 0, hints: 0 })).toBe(3);
    expect(starsFor({ mistakes: 1, hints: 0 })).toBe(3);
    expect(starsFor({ mistakes: 1, hints: 2 })).toBe(2);
    expect(starsFor({ mistakes: 2, hints: 2 })).toBe(1);
  });
});
