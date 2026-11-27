import { describe, expect, it } from 'vitest';
import { ANIMALS } from './art';
import game, { type AnimalSudokuStage } from './index';
import { planLayout } from './layout';
import { candidates, completedUnits, conflicts, countSolutions, difficulty, hintFor, logicSolve, makeShape, parseGrid, place, roomsValid, shapeOf, solve, starsFor, startPlay, toggleMark, units, whyHidden } from './model';

const shapeFor = (st: AnimalSudokuStage) => makeShape({ n: st.n, tall: st.tall, rooms: st.rooms, diag: st.diag });
const kindOf = (st: AnimalSudokuStage) => `${st.n}${st.tall ? 't' : ''}${st.rooms ? 'j' : ''}${st.diag ? 'x' : ''}`;

describe('animalsudoku stages', () => {
  it('has 30 stages in 6 chapters of 5, unique ids, one sticker per chapter', () => {
    expect(game.stages).toHaveLength(30);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(30);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(6);
    for (const c of chapters) {
      const list = game.stages.filter((s) => s.chapter === c);
      expect(list).toHaveLength(5);
      expect(list.filter((s) => s.sticker !== undefined).map((s) => s.id)).toEqual([list[4].id]);
    }
  });

  it('every chapter after the first two brings a new twist', () => {
    const ch = (k: number) => game.stages.slice(k * 5, k * 5 + 5);
    expect(ch(2).every((s) => s.tall)).toBe(true);
    expect(ch(3).every((s) => s.rooms)).toBe(true);
    expect(ch(3).some((s) => s.n === 5)).toBe(true);
    // the party chapter: a different set of friends on every board
    expect(new Set(ch(4).map((s) => s.animals.join())).size).toBe(5);
    expect(ch(5).filter((s) => s.diag).length).toBeGreaterThanOrEqual(3);
  });

  for (const st of game.stages) {
    it(`${st.id} ${st.title}: valid, one answer, solvable by looking only`, () => {
      const s = shapeFor(st);
      expect(roomsValid(s)).toBe(true);
      expect(st.puzzle).toHaveLength(st.n * st.n);
      expect(st.animals).toHaveLength(st.n);
      expect(new Set(st.animals).size).toBe(st.n);
      expect(st.animals.every((a) => a >= 0 && a < ANIMALS.length)).toBe(true);
      if (st.sticker !== undefined) expect(st.sticker).toBeLessThan(ANIMALS.length);
      const g = parseGrid(st.puzzle);
      expect(g.every((v) => v >= -1 && v < st.n)).toBe(true);
      expect(conflicts(s, g).size).toBe(0);
      expect(countSolutions(s, g, 2)).toBe(1);
      const logic = logicSolve(s, g);
      expect(logic).not.toBeNull();
      expect(logic!.grid).toEqual(solve(s, g));
      // short enough for the status line
      if (st.tip) expect(st.tip.length).toBeLessThanOrEqual(40);
    });
  }

  it('gets harder: within a chapter the same kind of board never gets easier; the first stages need no hidden steps', () => {
    for (let i = 1; i < game.stages.length; i++) {
      const a = game.stages[i - 1];
      const b = game.stages[i];
      if (a.chapter !== b.chapter || kindOf(a) !== kindOf(b)) continue;
      const da = difficulty(shapeFor(a), parseGrid(a.puzzle));
      const db = difficulty(shapeFor(b), parseGrid(b.puzzle));
      expect(db, `${b.id} after ${a.id}`).toBeGreaterThanOrEqual(da);
    }
    for (const st of game.stages.slice(0, 4)) {
      const steps = logicSolve(shapeFor(st), parseGrid(st.puzzle))!.steps;
      expect(steps.every((x) => x.kind === 'last')).toBe(true);
    }
    // the first board of each new twist starts gentle
    for (const id of ['t1', 'j1', 'x1']) {
      const st = game.stages.find((s) => s.id === id)!;
      const steps = logicSolve(shapeFor(st), parseGrid(st.puzzle))!.steps;
      expect(steps.filter((x) => x.kind !== 'last').length, id).toBeLessThanOrEqual(1);
    }
  });

  it('teaching stages 2 and 3 really need the column / the room', () => {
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

  it('diagonal stages really need the diagonals (without them there are more answers or no looking-only path)', () => {
    for (const st of game.stages.filter((s) => s.diag)) {
      const plain = makeShape({ n: st.n, tall: st.tall, rooms: st.rooms });
      const g = parseGrid(st.puzzle);
      expect(countSolutions(plain, g, 2) > 1 || logicSolve(plain, g) === null, st.id).toBe(true);
    }
  });

  it('every stage clears with three stars when played by the hint alone without mistakes (hint count excluded)', () => {
    for (const st of game.stages) {
      const s = shapeFor(st);
      const answer = solve(s, parseGrid(st.puzzle))!;
      let p = startPlay(s, st.puzzle);
      for (let k = 0; k < st.n * st.n; k++) {
        const h = hintFor(p, answer);
        if (!h) break;
        expect(h.type).toBe('step');
        if (h.type === 'step') p = place(p, h.step.cell, h.step.animal);
      }
      expect(p.grid).toEqual(answer);
      expect(starsFor(p)).toBe(3);
    }
  });
});

describe('animalsudoku rules', () => {
  const s = shapeOf(6);
  it('rooms are 2 rows by 3 columns on 6x6, 3 by 2 when tall, free shapes from a map', () => {
    const box0 = units(s).find((u) => u.kind === 'box' && u.index === 0)!;
    expect(box0.cells).toEqual([0, 1, 2, 6, 7, 8]);
    const box1 = units(s).find((u) => u.kind === 'box' && u.index === 1)!;
    expect(box1.cells).toEqual([3, 4, 5, 9, 10, 11]);
    const tall = makeShape({ n: 6, tall: true });
    expect(units(tall).find((u) => u.kind === 'box' && u.index === 0)!.cells).toEqual([0, 1, 6, 7, 12, 13]);
    const j = makeShape({ n: 5, rooms: 'aaabbaacbbdcccbddceeddeee' });
    expect(roomsValid(j)).toBe(true);
    expect(units(j).find((u) => u.kind === 'box' && u.index === 2)!.cells).toEqual([7, 11, 12, 13, 17]);
    expect(roomsValid(makeShape({ n: 4, rooms: 'aabbaabbccddcdcd' }))).toBe(false); // room d in two pieces
  });

  it('diagonals are units on a diag board', () => {
    const x = makeShape({ n: 4, diag: true });
    const d = units(x).filter((u) => u.kind === 'diag');
    expect(d.map((u) => u.cells)).toEqual([[0, 5, 10, 15], [3, 6, 9, 12]]);
    expect(units(shapeOf(4)).some((u) => u.kind === 'diag')).toBe(false);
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

  it('place: only visible clashes count as mistakes, same animal again empties, givens are fixed, marks leave peers', () => {
    const st = game.stages[0];
    let p = startPlay(4, st.puzzle);
    expect(place(p, 0, 3)).toBe(p);
    p = toggleMark(p, 4, 0);
    p = toggleMark(p, 4, 1);
    expect(p.marks[4]).toBe(0b11);
    p = place(p, 3, 0); // 고양이 is already in row 1: a clash
    expect(p.mistakes).toBe(1);
    expect(conflicts(p.shape, p.grid).has(3)).toBe(true);
    expect(p.marks[4]).toBe(0b11); // cell 4 is not a peer of cell 3
    const answer = solve(shapeOf(4), parseGrid(st.puzzle))!;
    expect(hintFor(p, answer)).toEqual({ type: 'wrong', cell: 3 });
    p = place(p, 3, 0);
    expect(p.grid[3]).toBe(-1);
    p = place(p, 3, 3);
    expect(p.grid[3]).toBe(3);
    expect(p.mistakes).toBe(1);
    p = place(p, 4, 0);
    expect(p.marks[4]).toBe(0);
  });

  it('a quiet wrong animal (no clash) costs nothing, and the hint points at it for free', () => {
    // stage 5 has many blanks: find a wrong animal that clashes with nothing
    const st = game.stages[4];
    const sh = shapeOf(4);
    const start = parseGrid(st.puzzle);
    const answer = solve(sh, start)!;
    let found = false;
    for (let i = 0; i < 16 && !found; i++) {
      if (start[i] >= 0) continue;
      for (const a of candidates(sh, start, i)) {
        if (a === answer[i]) continue;
        const p = place(startPlay(4, st.puzzle), i, a);
        expect(p.mistakes).toBe(0);
        expect(hintFor(p, answer)).toEqual({ type: 'wrong', cell: i });
        found = true;
        break;
      }
    }
    expect(found).toBe(true);
  });

  it('completedUnits and whyHidden', () => {
    const sh = shapeOf(4);
    const g = parseGrid('123.............');
    expect(completedUnits(sh, g, 2)).toEqual([]);
    g[3] = 3;
    expect(completedUnits(sh, g, 3).map((u) => u.kind)).toEqual(['row']);
    // hidden single: 고양이 (0) in row 2 fits only cell 7 because cells 4, 5 see a 고양이
    const h = parseGrid('1.....2..1......');
    const step = { cell: 7, animal: 0, kind: 'hidden' as const, unit: units(sh).find((u) => u.kind === 'row' && u.index === 1)! };
    const why = whyHidden(sh, h, step);
    expect(why.blocked.sort()).toEqual([4, 5]);
    expect(why.blockers.length).toBeGreaterThan(0);
    for (const b of why.blockers) expect(h[b]).toBe(0);
  });

  it('stars: 3 for at most one slip or hint, 2 up to three, else 1', () => {
    expect(starsFor({ mistakes: 0, hints: 0 })).toBe(3);
    expect(starsFor({ mistakes: 1, hints: 0 })).toBe(3);
    expect(starsFor({ mistakes: 1, hints: 2 })).toBe(2);
    expect(starsFor({ mistakes: 2, hints: 2 })).toBe(1);
  });
});

describe('animalsudoku layout', () => {
  it('uses spare height on tall phones and keeps picks at least 44px', () => {
    // board area of a Fold5 cover screen (about 320 × 640 after header, status and tools)
    const p = planLayout(320, 640, 6, false);
    expect(p.g).toBe(320);
    expect(p.pick).toBeGreaterThanOrEqual(80);
    expect(p.bh).toBeLessThanOrEqual(640);
    for (const [w, h, n] of [[360, 560, 6], [360, 560, 4], [640, 520, 6], [600, 600, 5], [320, 480, 6]]) {
      const q = planLayout(w, h, n, false);
      expect(q.bw).toBeLessThanOrEqual(w + 0.5);
      expect(q.bh).toBeLessThanOrEqual(h + 0.5);
      expect(q.pick).toBeGreaterThanOrEqual(44);
      expect(q.g).toBeGreaterThanOrEqual(Math.min(w, h) * 0.72);
    }
  });
  it('the Flip cover gets a bigger grid with the palette beside it', () => {
    const p = planLayout(280, 235, 6, true);
    expect(p.mode).toBe('side');
    expect(p.g / 6).toBeGreaterThanOrEqual(34);
    expect(p.pick).toBeGreaterThanOrEqual(34);
  });
});
