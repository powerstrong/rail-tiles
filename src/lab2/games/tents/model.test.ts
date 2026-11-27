import { describe, expect, it } from 'vitest';
import game from './index';
import {
  EMPTY,
  GRASS,
  TENT,
  badTents,
  countSolutions,
  cycled,
  hint,
  knowFrom,
  lineState,
  logicSolve,
  parse,
  perfectMatching,
  randomBoard,
  rng,
  setMarks,
  solved,
  start,
  starsFor,
  type PlayState,
} from './model';

const puzzles = game.stages.map((s) => ({ stage: s, p: parse(s.grid) }));
const difficulty = (r: ReturnType<typeof logicSolve>) => r.counts.line * 2 + r.counts.paired;

describe('숲속 캠핑 stages', () => {
  it('has 15 stages in 3 chapters of 5, ids unique, tips in chapter 1', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
    expect(game.stages.filter((s) => s.chapter === chapters[0]).every((s) => s.tip)).toBe(true);
  });

  for (const { stage, p } of puzzles) {
    it(`${stage.id} (${p.rows}x${p.cols}): valid answer, unique, solved by logic with no guessing`, () => {
      const trees = p.tree.filter(Boolean).length;
      expect(p.answer.filter(Boolean).length).toBe(trees);
      const answer: PlayState = { marks: p.answer.map((a) => (a ? TENT : EMPTY)) };
      expect(solved(p, answer)).toBe(true);
      expect(countSolutions(p)).toBe(1);
      const r = logicSolve(p, 2);
      expect(r.solved).toBe(true);
      // every deduction agrees with the answer
      for (const st of r.steps) expect(st.tent).toBe(p.answer[st.i]);
      if (stage.chapter === game.stages[0].chapter) expect(logicSolve(p, 1).solved).toBe(true);
    });
  }

  it('boards grow and never get easier chapter to chapter', () => {
    const sizes = puzzles.map(({ p }) => p.rows * p.cols);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThanOrEqual(sizes[i - 1]);
    const byChapter = [0, 5, 10].map((k) => puzzles.slice(k, k + 5).map(({ p }) => difficulty(logicSolve(p, 2))));
    expect(Math.max(...byChapter[0])).toBe(0); // chapter 1: only the basic rules
    expect(Math.min(...byChapter[2])).toBeGreaterThanOrEqual(Math.max(...byChapter[0]));
    expect(byChapter[2].reduce((a, b) => a + b)).toBeGreaterThan(byChapter[1].reduce((a, b) => a + b));
  });

  it('following hints from an empty board always reaches the answer (three hints in a row never loop)', () => {
    for (const { p } of puzzles) {
      let s = start(p);
      for (let n = 0; n < p.rows * p.cols && !solved(p, s); n++) {
        const h = hint(p, s);
        expect(h).not.toBeNull();
        expect(h!.kind).toBe('step');
        if (h!.kind !== 'step') break;
        s = setMarks(p, s, [h!.step.i], h!.step.tent ? TENT : GRASS);
      }
      expect(solved(p, s)).toBe(true);
    }
  });
});

describe('숲속 캠핑 rules', () => {
  const p = parse(['.A.', '.T.', '...']);

  it('tap cycles empty → ✕ → tent → empty (or tent first)', () => {
    expect(cycled(EMPTY, 'grass-first')).toBe(GRASS);
    expect(cycled(GRASS, 'grass-first')).toBe(TENT);
    expect(cycled(TENT, 'grass-first')).toBe(EMPTY);
    expect(cycled(EMPTY, 'tent-first')).toBe(TENT);
    expect(cycled(TENT, 'tent-first')).toBe(GRASS);
    expect(cycled(GRASS, 'tent-first')).toBe(EMPTY);
  });

  it('trees cannot be marked, ✕ marks do not matter for the clear', () => {
    let s = setMarks(p, start(p), [4], TENT);
    expect(s.marks[4]).toBe(EMPTY);
    s = setMarks(p, s, [1], TENT);
    expect(solved(p, s)).toBe(true);
    s = setMarks(p, s, [0, 2, 6, 7, 8], GRASS);
    expect(solved(p, s)).toBe(true);
  });

  it('flags touching tents, tents without a tree and broken line counts', () => {
    const q = parse(['A.A', 'T.T', '...']);
    let s = setMarks(q, start(q), [0, 1], TENT);
    expect([...badTents(q, s)].sort()).toEqual([0, 1]);
    expect(lineState(q, s, [0, 1, 2], 2)).toBe('full');
    expect(lineState(q, setMarks(q, s, [2], GRASS), [0, 1, 2], 2)).toBe('done');
    expect(lineState(q, start(q), [6, 7, 8], 0)).toBe('full');
    s = setMarks(q, s, [2], TENT);
    expect(lineState(q, s, [0, 1, 2], 2)).toBe('over');
    s = setMarks(q, start(q), [6, 7, 8], GRASS);
    expect(lineState(q, s, [6, 7, 8], 0)).toBe('done');
    expect(lineState(q, setMarks(q, start(q), [0, 2], GRASS), [0, 1, 2], 2)).toBe('over');
  });

  it('two tents beside one tree are not a solution even with the right counts', () => {
    const q = parse(['.T.', 'ATA', '...']);
    const s = setMarks(q, start(q), [3, 5], TENT);
    expect(perfectMatching(q, (i) => s.marks[i] === TENT)).toBe(false);
  });

  it('hint points at a wrong mark first', () => {
    const s = setMarks(p, start(p), [3], TENT);
    expect(hint(p, s)).toEqual({ kind: 'wrong', i: 3 });
    const g = setMarks(p, start(p), [1], GRASS);
    expect(hint(p, g)).toEqual({ kind: 'wrong', i: 1 });
  });

  it('stars: no hint = 3, one = 2, more = 1', () => {
    expect([starsFor(0), starsFor(1), starsFor(2), starsFor(9)]).toEqual([3, 2, 1, 1]);
  });

  it('the logic solver is sound on random boards (never contradicts a unique answer)', () => {
    let checked = 0;
    for (let seed = 1; seed < 400 && checked < 40; seed++) {
      const q = randomBoard(6, 6, 7, rng(seed));
      if (!q || countSolutions(q) !== 1) continue;
      checked++;
      for (const st of logicSolve(q, 2).steps) expect(st.tent).toBe(q.answer[st.i]);
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('knowFrom treats trees as known', () => {
    const k = knowFrom(p);
    expect(k[4]).toBe(0);
    expect(k[0]).toBe(-1);
  });
});
