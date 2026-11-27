import { describe, expect, it } from 'vitest';
import game from './index';
import { type Draw, type Graph, completable, emptyDraw, hint, minClearance, minNodeGap, oddNodes, solve, solved, starsFor, startNodes, step, stuck, trapRate } from './model';
import { stages } from './stages';

const walk = (g: Graph, seq: number[]): Draw => {
  let d: Draw = { path: [seq[0]], used: [] };
  for (const n of seq.slice(1)) {
    const next = step(g, d, n);
    if (!next) throw new Error(`no line ${d.path[d.path.length - 1]}→${n}`);
    d = next;
  }
  return d;
};

describe('한붓 별자리 rules', () => {
  const house: Graph = stages[3];

  it('draws only along open lines, never twice', () => {
    let d = walk(house, [2]);
    expect(step(house, d, 0)).toBeNull(); // no line 2-0
    d = walk(house, [2, 3]);
    expect(step(house, d, 2)).toBeNull(); // 2-3 already drawn
  });

  it('knows when a try is stuck', () => {
    // Start at an even star of the house: drawing round the square back to it leaves the roof undrawable.
    const d = walk(house, [0, 1, 2, 3, 0]);
    expect(stuck(house, d)).toBe(true);
    expect(solved(house, d)).toBe(false);
  });

  it('double lines are separate lines', () => {
    const g: Graph = { nodes: [[0, 0], [1, 0]], edges: [[0, 1], [0, 1]] };
    const d = walk(g, [0, 1, 0]);
    expect(solved(g, d)).toBe(true);
  });

  it('hint: start stars first, then a safe line, and rewinds a doomed try', () => {
    expect(hint(house, emptyDraw())).toEqual({ kind: 'start', nodes: [2, 3] });
    const h = hint(house, walk(house, [2]));
    expect(h.kind).toBe('edge');
    if (h.kind === 'edge') expect(completable(house, [h.edge], h.to)).toBe(true);
    // Ribbon: 1→4→2→3→4 strands the left loop.
    const bad = walk(stages[4], [1, 4, 2, 3, 4]);
    expect(stuck(stages[4], bad)).toBe(true);
    const hb = hint(stages[4], bad);
    expect(hb.kind).toBe('edge');
    if (hb.kind === 'edge') expect(hb).toMatchObject({ back: 2, from: 2 });
  });

  it('stars: 3 with no slips, 2 with one or two, 1 with more', () => {
    expect([0, 1, 2, 3, 9].map(starsFor)).toEqual([3, 2, 2, 1, 1]);
  });
});

describe('every stage', () => {
  it('has 15 stages in 3 chapters of 5', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(stages.filter((s) => s.chapter === c)).toHaveLength(5);
  });

  for (const [i, s] of stages.entries()) {
    describe(`${i + 1}. ${s.title}`, () => {
      it('is one-stroke drawable (0 or 2 odd stars, connected) and the solver draws every line once', () => {
        expect([0, 2]).toContain(oddNodes(s).length);
        for (const start of startNodes(s)) {
          const seq = solve(s, start);
          expect(seq).not.toBeNull();
          const d = walk(s, seq!);
          expect(solved(s, d)).toBe(true);
          // Par: one stroke per line, exactly.
          expect(d.used.length).toBe(s.edges.length);
        }
        // An odd-start graph cannot be drawn from an even star.
        if (oddNodes(s).length === 2) {
          const even = s.nodes.findIndex((_, n) => !oddNodes(s).includes(n));
          expect(solve(s, even)).toBeNull();
        }
      });

      it('stars sit apart and no line passes over another star', () => {
        expect(minNodeGap(s)).toBeGreaterThanOrEqual(1);
        expect(minClearance(s)).toBeGreaterThanOrEqual(0.85);
        const ids = new Set(s.nodes.map((p) => p.join(',')));
        expect(ids.size).toBe(s.nodes.length);
        for (const [a, b] of s.edges) expect(a).not.toBe(b);
      });

      it('following hints from any state always finishes', () => {
        let d: Draw = emptyDraw();
        for (let k = 0; k < 200 && !solved(s, d); k++) {
          const h = hint(s, d);
          if (h.kind === 'start') d = { path: [h.nodes[0]], used: [] };
          else if (h.kind === 'edge') d = step(s, { path: d.path.slice(0, d.path.length - h.back), used: d.used.slice(0, d.used.length - h.back) }, h.to)!;
        }
        expect(solved(s, d)).toBe(true);
      });
    });
  }

  it('chapter 1 is gentle, later chapters grow and get trickier', () => {
    const byCh = (c: number) => stages.slice(c * 5, c * 5 + 5);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const edges = [0, 1, 2].map((c) => avg(byCh(c).map((s) => s.edges.length)));
    const traps = [0, 1, 2].map((c) => avg(byCh(c).map((s) => trapRate(s))));
    expect(edges[0]).toBeLessThan(edges[1]);
    expect(edges[1]).toBeLessThan(edges[2]);
    expect(traps[0]).toBeLessThan(traps[1]);
    expect(traps[1]).toBeLessThan(traps[2]);
    // The very first stages cannot be failed (from the right start), so the rule is learned first.
    expect(trapRate(stages[0])).toBe(0);
    expect(trapRate(stages[1])).toBe(0);
    for (const s of byCh(0)) expect(s.tip).toBeTruthy();
  });
});
