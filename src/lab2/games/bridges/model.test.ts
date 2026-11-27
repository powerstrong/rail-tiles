import { describe, expect, it } from 'vitest';
import game from './index';
import { blockerOf, connected, countSolutions, cycle, deduce, empty, hintFor, logicSolve, par, parse, solved, starsFor } from './model';

const sizes = game.stages.map((s) => [s.rows[0].length, s.rows.length]);

describe('섬 다리 놓기 rules', () => {
  it('finds straight edges and crossings', () => {
    const p = parse(['.1.', '2.2', '.1.']);
    expect(p.islands).toHaveLength(4);
    expect(p.edges).toHaveLength(2);
    expect(p.crosses[0]).toEqual([1]);
    let c = cycle(p, empty(p), 0)!;
    expect(c).toEqual([1, 0]);
    expect(cycle(p, c, 1)).toBeNull();
    expect(blockerOf(p, c, 1)).toBe(0);
    c = cycle(p, cycle(p, c, 0)!, 0)!;
    expect(c).toEqual([0, 0]);
    // this one has no answer: the two pairs would have to cross
    expect(countSolutions(p)).toBe(0);
  });

  it('needs every island connected', () => {
    const p = parse(['2.2', '...', '1.1']);
    // AB=2, CD=1 fills every number but leaves two groups
    const split = p.edges.map((e) => (p.islands[e.a].r === p.islands[e.b].r ? (p.islands[e.a].r === 0 ? 2 : 1) : 0));
    expect(connected(p, split)).toBe(false);
    expect(solved(p, split)).toBe(false);
    expect(countSolutions(p)).toBe(1);
  });

  it('stars: par = total bridges, extra actions and hints cost stars', () => {
    const p = parse(['2..2']);
    expect(par(p)).toBe(2);
    expect(starsFor(p, 2, 0)).toBe(3);
    expect(starsFor(p, 4, 0)).toBe(3);
    expect(starsFor(p, 5, 0)).toBe(2);
    expect(starsFor(p, 2, 1)).toBe(2);
    expect(starsFor(p, 2, 2)).toBe(1);
    expect(starsFor(p, 6, 0)).toBe(2);
    expect(starsFor(p, 7, 0)).toBe(1);
  });
});

describe('섬 다리 놓기 stages', () => {
  it('has 15 stages in 3 chapters of 5, growing in size', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const ch of chapters) expect(game.stages.filter((s) => s.chapter === ch)).toHaveLength(5);
    const islands = game.stages.map((s) => parse(s.rows).islands.length);
    for (let i = 1; i < islands.length; i++) expect(islands[i]).toBeGreaterThanOrEqual(islands[i - 1]);
    for (const [w, h] of sizes) {
      expect(w).toBeLessThanOrEqual(7);
      expect(h).toBeLessThanOrEqual(10);
    }
    for (const s of game.stages) for (const r of s.rows) expect(r.length).toBe(s.rows[0].length);
  });

  for (const stage of game.stages) {
    it(`${stage.id} ${stage.title}: one answer, solved by logic alone, hints reach it at par`, () => {
      const p = parse(stage.rows);
      expect(countSolutions(p, 2)).toBe(1);
      const answer = logicSolve(p);
      expect(answer).not.toBeNull();
      expect(solved(p, answer!)).toBe(true);
      // following hints one step at a time solves it in exactly par actions
      let c = empty(p);
      let steps = 0;
      while (!solved(p, c)) {
        const h = hintFor(p, answer!, c);
        expect(h.kind).toBe('add');
        if (h.kind !== 'add') break;
        c = cycle(p, c, h.edge)!;
        expect(c).not.toBeNull();
        steps++;
        expect(steps).toBeLessThanOrEqual(par(p));
      }
      expect(steps).toBe(par(p));
      expect(starsFor(p, steps, 0)).toBe(3);
    });
  }

  it('hint points at a wrong bridge first', () => {
    const p = parse(game.stages[3].rows);
    const answer = logicSolve(p)!;
    const wrongEdge = answer.findIndex((v) => v === 0);
    const c = cycle(p, empty(p), wrongEdge)!;
    expect(hintFor(p, answer, c)).toEqual({ kind: 'wrong', edge: wrongEdge });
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
