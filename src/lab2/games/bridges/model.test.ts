import { describe, expect, it } from 'vitest';
import game from './index';
import {
  addBridge, blockerOf, connected, countSolutions, deduce, difficulty, empty, groups, hintFor, hintKey, hintLive, hintText,
  isFull, isOver, left, logicSolve, parse, removeBridge, solved, splitGroups, starsFor, total, tour,
} from './model';

const add = (p: ReturnType<typeof parse>, c: number[], e: number) => {
  const r = addBridge(p, c, e);
  if (!('counts' in r)) throw new Error('not added');
  return r.counts;
};

describe('섬 다리 놓기 rules', () => {
  it('finds straight edges and crossings', () => {
    const p = parse(['.1.', '2.2', '.1.']);
    expect(p.islands).toHaveLength(4);
    expect(p.edges).toHaveLength(2);
    expect(p.crosses[0]).toEqual([1]);
    const c = add(p, empty(p), 0);
    expect(c).toEqual([1, 0]);
    expect(addBridge(p, c, 1)).toEqual({ blocked: 0 });
    expect(blockerOf(p, c, 1)).toBe(0);
    // this one has no answer: the two pairs would have to cross
    expect(countSolutions(p)).toBe(0);
  });

  it('adding goes up to 2, a tap on a bridge takes one away', () => {
    const p = parse(['2..2']);
    let c = add(p, empty(p), 0);
    c = add(p, c, 0);
    expect(c).toEqual([2]);
    expect(addBridge(p, c, 0)).toEqual({ max: true });
    expect(removeBridge(c, 0)).toEqual([1]);
    expect(removeBridge([1], 0)).toEqual([0]);
    expect(removeBridge([0], 0)).toBeNull();
  });

  it('rocks stop a line', () => {
    const p = parse(['1#1', '...', '2.2']);
    expect(p.rocks).toEqual([1]);
    // top pair cannot join across the rock
    expect(p.edges.some((e) => p.islands[e.a].r === 0 && p.islands[e.b].r === 0)).toBe(false);
    expect(countSolutions(p)).toBe(1);
  });

  it('? islands need one bridge or more', () => {
    const p = parse(['?..2']);
    expect(p.islands[0].q).toBe(true);
    expect(left(p, [1], 0)).toBe(0);
    expect(isFull(p, [0], 0)).toBe(false);
    expect(isFull(p, [2], 0)).toBe(true);
    expect(isOver(p, [2], 0)).toBe(false);
    expect(countSolutions(p)).toBe(1);
    expect(logicSolve(p)).toEqual([2]);
  });

  it('needs every island connected and explains a split', () => {
    const p = parse(['2.2', '...', '1.1']);
    // AB=2, CD=1 fills every number but leaves two groups
    const split = p.edges.map((e) => (p.islands[e.a].r === p.islands[e.b].r ? (p.islands[e.a].r === 0 ? 2 : 1) : 0));
    expect(connected(p, split)).toBe(false);
    expect(solved(p, split)).toBe(false);
    expect(splitGroups(p, split)).toHaveLength(2);
    expect(groups(p, empty(p))).toHaveLength(4);
    expect(splitGroups(p, empty(p))).toBeNull();
    expect(countSolutions(p)).toBe(1);
    // the hint for the split says "only one here" and stays until it is fixed
    const answer = logicSolve(p)!;
    const h = hintFor(p, answer, split);
    expect(h.kind).toBe('wrong');
    expect(hintText(h, 2)).toContain('하나만');
    expect(hintLive(h, split)).toBe(true);
    if (h.kind !== 'wrong') return;
    expect(hintLive(h, removeBridge(split, h.edge)!)).toBe(false);
  });

  it('stars count hints only', () => {
    expect(starsFor(0)).toBe(3);
    expect(starsFor(1)).toBe(2);
    expect(starsFor(2)).toBe(2);
    expect(starsFor(3)).toBe(1);
  });

  it('the clear-screen tour visits every island over built bridges', () => {
    const p = parse(game.stages[9].rows);
    const answer = logicSolve(p)!;
    const t = tour(p, answer);
    expect(new Set(t).size).toBe(p.islands.length);
    for (let k = 1; k < t.length; k++) {
      const e = p.byIsland[t[k - 1]].find((x) => p.edges[x].a === t[k] || p.edges[x].b === t[k])!;
      expect(answer[e]).toBeGreaterThan(0);
    }
  });
});

describe('섬 다리 놓기 stages', () => {
  it('has 30 stages in 6 chapters of 5, small enough for phones', () => {
    expect(game.stages).toHaveLength(30);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(6);
    for (const ch of chapters) expect(game.stages.filter((s) => s.chapter === ch)).toHaveLength(5);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(30);
    for (const s of game.stages) {
      expect(s.rows[0].length).toBeLessThanOrEqual(7);
      expect(s.rows.length).toBeLessThanOrEqual(12);
      for (const r of s.rows) expect(r.length).toBe(s.rows[0].length);
    }
  });

  it('each chapter gets harder after its teaching stages', () => {
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    for (const ch of chapters.slice(1)) {
      const list = game.stages.filter((s) => s.chapter === ch);
      const d = list.map((s) => difficulty(parse(s.rows)));
      // teaching stages (with a tip) come first, then the rest never gets easier
      const firstPlain = list.findIndex((s) => !s.tip);
      expect(list.slice(firstPlain).every((s) => !s.tip)).toBe(true);
      for (let i = firstPlain + 1; i < d.length; i++) expect(d[i], `${ch} ${i}`).toBeGreaterThanOrEqual(d[i - 1]);
      // the first stage of a chapter is a small one that teaches its twist
      expect(d[0]).toBeLessThan(d[d.length - 1]);
      expect(game.stages.find((s) => s.chapter === ch)!.tip).toBeTruthy();
    }
  });

  it('twists: rocks in chapter 3, ? islands in chapter 4, both in chapter 6; every rock blocks a line', () => {
    const by = (n: number) => game.stages.filter((s) => s.id.startsWith(`${n}-`)).map((s) => parse(s.rows));
    for (const p of by(3)) expect(p.rocks.length).toBeGreaterThan(0);
    for (const p of by(4)) expect(p.islands.some((i) => i.q)).toBe(true);
    const six = by(6);
    expect(six.some((p) => p.rocks.length > 0)).toBe(true);
    expect(six.some((p) => p.islands.some((i) => i.q))).toBe(true);
    for (const s of game.stages) {
      const p = parse(s.rows);
      for (const k of p.rocks) {
        const rows = s.rows.map((r, ri) => (ri === Math.floor(k / p.w) ? r.slice(0, k % p.w) + '.' + r.slice((k % p.w) + 1) : r));
        expect(parse(rows).edges.length, `${s.id} rock ${k}`).toBeGreaterThan(p.edges.length);
      }
    }
  });

  for (const stage of game.stages) {
    it(`${stage.id} ${stage.title}: one answer, solved by logic alone, hints reach it`, () => {
      const p = parse(stage.rows);
      expect(countSolutions(p, 2)).toBe(1);
      const answer = logicSolve(p);
      expect(answer).not.toBeNull();
      expect(solved(p, answer!)).toBe(true);
      // following hints one step at a time solves it with exactly the answer's bridges
      let c = empty(p);
      let steps = 0;
      const seen = new Set<string>();
      while (!solved(p, c)) {
        const h = hintFor(p, answer!, c);
        expect(h.kind).toBe('add');
        if (h.kind !== 'add') break;
        expect(hintText(h, c[h.edge]).length).toBeLessThanOrEqual(17);
        seen.add(hintKey(h));
        c = add(p, c, h.edge);
        steps++;
        expect(steps).toBeLessThanOrEqual(total(answer!));
      }
      expect(steps).toBe(total(answer!));
      expect(seen.size).toBe(steps);
    });
  }

  it('hint points at a wrong bridge first', () => {
    const p = parse(game.stages[3].rows);
    const answer = logicSolve(p)!;
    const wrongEdge = answer.findIndex((v) => v === 0);
    const c = add(p, empty(p), wrongEdge);
    expect(hintFor(p, answer, c)).toEqual({ kind: 'wrong', edge: wrongEdge, keep: 0 });
  });

  it('logic deductions never contradict the answer', () => {
    for (const stage of game.stages) {
      const p = parse(stage.rows);
      const d = deduce(p);
      const answer = logicSolve(p)!;
      expect(d.ok).toBe(true);
      d.lo.forEach((v, e) => expect(v).toBe(answer[e]));
    }
  });
});
