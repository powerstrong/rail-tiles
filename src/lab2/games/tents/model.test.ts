import { describe, expect, it } from 'vitest';
import game from './index';
import {
  EMPTY,
  GRASS,
  TENT,
  badTents,
  countSolutions,
  far,
  format,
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
  stream,
  tapped,
  treeMoods,
  type PlayState,
} from './model';

const puzzles = game.stages.map((s) => ({ stage: s, p: parse(s.grid, !!s.assist) }));
const difficulty = (r: ReturnType<typeof logicSolve>) => r.counts.line * 2 + r.counts.paired;
const chapters = [...new Set(game.stages.map((s) => s.chapter))];
const byChapter = chapters.map((c) => puzzles.filter(({ stage }) => stage.chapter === c));
const answerState = (p: ReturnType<typeof parse>): PlayState => ({ marks: p.answer.map((a) => (a ? TENT : EMPTY)), auto: p.answer.map(() => false) });

describe('숲속 캠핑 stages', () => {
  it('has 30 stages in 6 chapters of 5, ids unique, tips in chapter 1', () => {
    expect(game.stages).toHaveLength(30);
    expect(chapters).toHaveLength(6);
    for (const c of byChapter) expect(c).toHaveLength(5);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(30);
    expect(byChapter[0].every(({ stage }) => stage.tip && !stage.assist)).toBe(true);
    // every chapter after the first opens with a tip for its new idea, and has the helper on
    for (const c of byChapter.slice(1)) {
      expect(c[0].stage.tip).toBeTruthy();
      expect(c.every(({ stage }) => stage.assist)).toBe(true);
    }
  });

  for (const { stage, p } of puzzles) {
    it(`${stage.id} (${p.rows}x${p.cols}): valid answer, unique, solved by logic with no guessing`, () => {
      const trees = p.tree.filter(Boolean).length;
      expect(p.answer.filter(Boolean).length).toBe(trees);
      expect(solved(p, answerState(p))).toBe(true);
      expect(countSolutions(p)).toBe(1);
      const r = logicSolve(p, 2);
      expect(r.solved).toBe(true);
      for (const st of r.steps) expect(st.tent).toBe(p.answer[st.i]);
      // no 8x8+ board: cells must stay big enough on a 344px cover screen
      expect(Math.max(p.rows, p.cols)).toBeLessThanOrEqual(8);
    });
  }

  it('chapter 1 and 2 need only the basic rules; chapter 3 teaches one line count first', () => {
    for (const { p } of [...byChapter[0], ...byChapter[1]]) expect(logicSolve(p, 1).solved).toBe(true);
    const [first, second] = byChapter[2];
    for (const { p } of [first, second]) {
      const r = logicSolve(p, 2);
      expect(r.counts.line).toBe(1);
      expect(r.counts.paired).toBe(0);
      expect(p.rows).toBe(5);
    }
  });

  it('each chapter adds its twist: stream, mushrooms + friends, all together', () => {
    const has = (k: number, ch: string) => byChapter[k].some(({ stage }) => stage.grid.join('').includes(ch));
    expect(has(2, 'W')).toBe(true);
    expect(has(3, 'M') && has(3, 'G')).toBe(true);
    expect(has(5, 'W') && has(5, 'M') && has(5, 'G')).toBe(true);
    expect(new Set(game.stages.map((s) => s.theme ?? 'meadow')).size).toBeGreaterThanOrEqual(5);
  });

  it('boards grow and chapters get harder', () => {
    const size = ({ p }: (typeof puzzles)[number]) => p.rows * p.cols;
    // chapter 3 starts small again to teach the line rule; otherwise sizes never shrink within a chapter
    for (const c of byChapter) for (let i = 1; i < c.length; i++) expect(size(c[i])).toBeGreaterThanOrEqual(size(c[i - 1]));
    const sums = byChapter.map((c) => c.reduce((a, { p }) => a + difficulty(logicSolve(p, 2)), 0));
    for (let k = 3; k < sums.length; k++) expect(sums[k]).toBeGreaterThan(sums[k - 1]);
    expect(sums[2]).toBeGreaterThan(sums[1]);
  });

  it('the helper leaves far less busywork on big boards', () => {
    for (const { p } of byChapter[4]) {
      const free = p.fixed.filter((f) => !f).length;
      expect(free).toBeLessThan(p.rows * p.cols * 0.6);
    }
  });

  it('following hints from the start always reaches the answer', () => {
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

  it('the tent tool puts and takes tents, the ✕ tool puts and takes ✕', () => {
    expect(tapped(EMPTY, 'tent')).toBe(TENT);
    expect(tapped(GRASS, 'tent')).toBe(TENT);
    expect(tapped(TENT, 'tent')).toBe(EMPTY);
    expect(tapped(EMPTY, 'grass')).toBe(GRASS);
    expect(tapped(TENT, 'grass')).toBe(GRASS);
    expect(tapped(GRASS, 'grass')).toBe(EMPTY);
  });

  it('trees cannot be marked, ✕ marks do not matter for the clear', () => {
    let s = setMarks(p, start(p), [4], TENT);
    expect(s.marks[4]).toBe(EMPTY);
    s = setMarks(p, s, [1], TENT);
    expect(solved(p, s)).toBe(true);
    s = setMarks(p, s, [0, 2, 6, 7, 8], GRASS);
    expect(solved(p, s)).toBe(true);
  });

  it('flags touching tents and tents without a tree, with the reason; broken line counts', () => {
    const q = parse(['A.A', 'T.T', '...']);
    let s = setMarks(q, start(q), [0, 1], TENT);
    expect(badTents(q, s).get(0)).toBe('touch');
    expect(badTents(q, s).get(1)).toBe('tree') // no tree beside it comes first;
    expect(badTents(q, setMarks(q, start(q), [7], TENT)).get(7)).toBe('tree');
    expect(lineState(q, s, [0, 1, 2], 2)).toBe('full');
    expect(lineState(q, setMarks(q, s, [2], GRASS), [0, 1, 2], 2)).toBe('done');
    expect(lineState(q, start(q), [6, 7, 8], 0)).toBe('full');
    s = setMarks(q, s, [2], TENT);
    expect(lineState(q, s, [0, 1, 2], 2)).toBe('over');
    expect(lineState(q, setMarks(q, start(q), [0, 2], GRASS), [0, 1, 2], 2)).toBe('over');
  });

  it('two tents beside one tree are not a solution even with the right counts', () => {
    const q = parse(['.T.', 'ATA', '...']);
    const s = setMarks(q, start(q), [3, 5], TENT);
    expect(perfectMatching(q, (i) => s.marks[i] === TENT)).toBe(false);
  });

  it('trees smile only for their own good tent', () => {
    // one tent between two trees: only one tree smiles
    const q = parse(['T.', 'AT', '..']);
    // q: trees at 0 and 3; tent at 2 touches tree 0 (up) and tree 3 (right)
    const one = treeMoods(q, setMarks(q, start(q), [2], TENT));
    expect(one.happy.size).toBe(1);
    expect(one.pairs.size).toBe(1);
    // a red (touching) tent makes nobody smile
    const r = parse(['TA.', '.AT', '...']);
    const bad = treeMoods(r, setMarks(r, start(r), [1, 4], TENT));
    expect(bad.happy.size).toBe(0);
    // a tree with every spot crossed out is sad
    const sad = treeMoods(p, setMarks(p, start(p), [1, 3, 5, 7], GRASS));
    expect(sad.sad.has(4)).toBe(true);
  });

  it('the helper: far cells start as fixed grass, ✕ appears around a tent and leaves with it', () => {
    const q = parse(['.....', '.A...', '.T...', '.....', '.....'], true);
    expect(far(q, 24)).toBe(true);
    let s = start(q);
    expect(s.marks[24]).toBe(GRASS);
    expect(setMarks(q, s, [24], EMPTY)).toBe(s); // fixed
    s = setMarks(q, s, [6], TENT);
    expect(s.auto[10] && s.auto[12]).toBe(true); // helper ✕ beside the tent
    expect(s.marks[10]).toBe(GRASS); // left of the tree, touches the tent
    s = setMarks(q, s, [6], EMPTY);
    expect(s.marks[10]).toBe(EMPTY);
    expect(s.auto.some(Boolean)).toBe(false);
    // a manual ✕ stays when the tent goes
    s = setMarks(q, setMarks(q, s, [12], GRASS), [6], TENT);
    s = setMarks(q, s, [6], EMPTY);
    expect(s.marks[12]).toBe(GRASS);
  });

  it('given tents, water and mushrooms are fixed and count for the rules', () => {
    const q = parse(['GT.', 'W.M', 'TA.'], true);
    const s = start(q);
    expect(s.marks[0]).toBe(TENT);
    expect(setMarks(q, s, [0, 3, 5], GRASS)).toBe(s);
    expect(solved(q, setMarks(q, s, [7], TENT))).toBe(true);
    expect(format(q)).toEqual(['GT.', 'W.M', 'TA.']);
  });

  it('hint points at a wrong mark first, newest first, and says why', () => {
    expect(hint(p, setMarks(p, start(p), [3], TENT))).toEqual({ kind: 'wrong', i: 3, why: 'line' });
    expect(hint(p, setMarks(p, start(p), [1], GRASS))).toEqual({ kind: 'wrong', i: 1, why: 'grass' });
    expect(hint(p, setMarks(p, start(p), [0], TENT))).toEqual({ kind: 'wrong', i: 0, why: 'tree' });
    const two = setMarks(p, start(p), [3, 5], TENT);
    expect(hint(p, two, [5, 3])).toMatchObject({ kind: 'wrong', i: 5 });
    expect(hint(p, two, [3, 5])).toMatchObject({ kind: 'wrong', i: 3 });
  });

  it('a line hint carries what the line needs and its candidate cells', () => {
    const st = game.stages.find((s) => s.id === 'c3-1')!;
    const q = parse(st.grid, true);
    const r = logicSolve(q, 2);
    const line = r.steps.find((x) => x.rule === 'line')!;
    expect(line.need).toBe(2);
    expect(line.cands).toHaveLength(3);
    expect(line.cands).toContain(line.i);
  });

  it('stars: 0-1 hints = 3, 2-3 = 2, more = 1', () => {
    expect([starsFor(0), starsFor(1), starsFor(2), starsFor(3), starsFor(4), starsFor(9)]).toEqual([3, 3, 2, 2, 1, 1]);
  });

  it('the logic solver is sound on random boards, with and without a stream and mushrooms', () => {
    let checked = 0;
    for (let seed = 1; seed < 600 && checked < 40; seed++) {
      const rand = rng(seed);
      const q = seed % 2 ? randomBoard(6, 6, 7, rand) : randomBoard(6, 6, 6, rand, stream(6, 6, rand), 2);
      if (!q || countSolutions(q) !== 1) continue;
      checked++;
      for (const st of logicSolve(q, 2).steps) expect(st.tent).toBe(q.answer[st.i]);
    }
    expect(checked).toBeGreaterThan(10);
  });

  it('knowFrom treats trees, water and mushrooms as grass and given tents as tents', () => {
    const k = knowFrom(p);
    expect(k[4]).toBe(0);
    expect(k[0]).toBe(-1);
    const q = parse(['GT.', 'W.M', 'TA.']);
    const kq = knowFrom(q);
    expect([kq[0], kq[3], kq[5]]).toEqual([1, 0, 0]);
  });
});
