import { describe, expect, it } from 'vitest';
import game from './index';
import {
  type Draw,
  type Graph,
  MAX_EDGES,
  blockedBy,
  completable,
  emptyDraw,
  hint,
  minClearance,
  minNodeGap,
  oddNodes,
  openEdges,
  other,
  solve,
  solveDraw,
  solved,
  starsFor,
  startNodes,
  step,
  stuck,
  trapRate,
  undoLine,
} from './model';
import { type StarsStage, stages } from './stages';

const walk = (g: Graph, seq: number[]): Draw => {
  let d: Draw = { path: [seq[0]], used: [] };
  for (const n of seq.slice(1)) {
    const next = step(g, d, n);
    if (!next) throw new Error(`no line ${d.path[d.path.length - 1]}→${n}`);
    d = next;
  }
  return d;
};

/** Up to `limit` complete one-stroke drawings of the picture with every twist removed. */
function plainSolutions(g: Graph, limit = 3000): Draw[] {
  const plain: Graph = { nodes: g.nodes, edges: g.edges };
  const out: Draw[] = [];
  const go = (d: Draw) => {
    if (out.length >= limit) return;
    if (solved(plain, d)) return void out.push(d);
    const cur = d.path[d.path.length - 1];
    for (const e of openEdges(plain, d.used, cur)) go({ path: [...d.path, other(g.edges[e], cur)], used: [...d.used, e] });
  };
  for (let s = 0; s < g.nodes.length; s++) go({ path: [s], used: [] });
  return out;
}

/** Is a full drawing allowed under the graph's arrows, locks and fixed start? */
function allowed(g: Graph, d: Draw): boolean {
  if (g.start !== undefined && d.path[0] !== g.start) return false;
  return d.used.every((e, k) => {
    const from = d.path[k];
    if (g.arrows?.includes(e) && g.edges[e][0] !== from) return false;
    const lock = g.locks?.find(([, l]) => l === e);
    return !lock || d.used.slice(0, k).includes(lock[0]);
  });
}

describe('한붓 별자리 rules', () => {
  const house: Graph = stages.find((s) => s.id === 's4')!;
  const ribbon: Graph = stages.find((s) => s.id === 's5')!;

  it('draws only along open lines, never twice', () => {
    let d = walk(house, [2]);
    expect(step(house, d, 0)).toBeNull(); // no line 2-0
    expect(blockedBy(house, d, 0)).toBe('none');
    d = walk(house, [2, 3]);
    expect(step(house, d, 2)).toBeNull(); // 2-3 already drawn
    expect(blockedBy(house, d, 2)).toBe('used');
  });

  it('knows when a try is stuck', () => {
    // Start at an even star of the house: drawing round the square back to it leaves the roof undrawable.
    const d = walk(house, [0, 1, 2, 3, 0]);
    expect(stuck(house, d)).toBe(true);
    expect(solved(house, d)).toBe(false);
  });

  it('double lines are separate lines, and a drag can pick which one', () => {
    const g: Graph = { nodes: [[0, 0], [1, 0]], edges: [[0, 1], [0, 1]] };
    expect(solved(g, walk(g, [0, 1, 0]))).toBe(true);
    expect(step(g, walk(g, [0]), 1, 1)!.used).toEqual([1]);
    expect(step(g, walk(g, [0]), 1)!.used).toEqual([0]);
  });

  it('arrows: a one-way line goes only forward', () => {
    const g: Graph = { nodes: [[0, 0], [1, 0], [2, 0]], edges: [[0, 1], [1, 2]], arrows: [1] };
    expect(step(g, walk(g, [2]), 1)).toBeNull();
    expect(blockedBy(g, walk(g, [2]), 1)).toBe('arrow');
    // A lone start star with no line out is not a failed try (no slip), just a start that cannot work.
    expect(stuck(g, walk(g, [2]))).toBe(false);
    expect(startNodes(g)).toEqual([0]);
    expect(solve(g)).toEqual([0, 1, 2]);
    expect(completable(g, [], 2)).toBe(false);
  });

  it('locks: a locked line opens after its key line', () => {
    // Triangle 0-1-2 with line 1-2 locked behind 0-1.
    const g: Graph = { nodes: [[0, 0], [1, 0], [0, 1]], edges: [[0, 1], [1, 2], [2, 0]], locks: [[0, 1]] };
    const d = walk(g, [2]);
    expect(step(g, d, 1)).toBeNull();
    expect(blockedBy(g, d, 1)).toBe('lock');
    expect(stuck(g, walk(g, [1]))).toBe(false);
    // From 1 the only line is the key 1-0; then 0-2; then the open lock 2-1.
    expect(solve(g, 1)).toEqual([1, 0, 2, 1]);
    // Going 2→0→1 draws the key, but then line 1-2 is the only one left and it is open.
    expect(solved(g, walk(g, [2, 0, 1, 2]))).toBe(true);
  });

  it('a fixed start star', () => {
    const g: Graph = { nodes: [[1, 0], [0, 2], [2, 2]], edges: [[0, 1], [1, 2], [2, 0]], start: 2 };
    expect(startNodes(g)).toEqual([2]);
    expect(completable(g, [], 0)).toBe(false);
    expect(solve(g)![0]).toBe(2);
  });

  it('hint: start stars first, then a safe line, and rewinds a doomed try', () => {
    expect(hint(house, emptyDraw())).toEqual({ kind: 'start', nodes: [2, 3] });
    const h = hint(house, walk(house, [2]));
    expect(h.kind).toBe('edge');
    if (h.kind === 'edge') expect(completable(house, [h.edge], h.to)).toBe(true);
    // Ribbon: 1→4→2→3→4 strands the left loop.
    const bad = walk(ribbon, [1, 4, 2, 3, 4]);
    expect(stuck(ribbon, bad)).toBe(true);
    const hb = hint(ribbon, bad);
    expect(hb.kind).toBe('edge');
    if (hb.kind === 'edge') expect(hb).toMatchObject({ back: 2, from: 2 });
  });

  it('undo removes one line, then the start star', () => {
    const d = walk(house, [2, 3, 0]);
    expect(undoLine(d)).toEqual(walk(house, [2, 3]));
    expect(undoLine(walk(house, [2]))).toEqual(emptyDraw());
  });

  it('stars: one slip is forgiven; 3 with 0-1, 2 with 2-3, 1 with more', () => {
    expect([0, 1, 2, 3, 4, 9].map(starsFor)).toEqual([3, 3, 2, 2, 1, 1]);
  });
});

const byCh = (c: number) => stages.slice(c * 5, c * 5 + 5);
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const hasDouble = (s: StarsStage) => new Set(s.edges.map(([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`))).size < s.edges.length;

describe('every stage', () => {
  it('has 30 stages in 6 chapters of 5, with unique ids', () => {
    expect(game.stages).toHaveLength(30);
    const chapters = [...new Set(stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(6);
    for (const c of chapters) expect(stages.filter((s) => s.chapter === c)).toHaveLength(5);
    expect(new Set(stages.map((s) => s.id)).size).toBe(30);
  });

  for (const [i, s] of stages.entries()) {
    describe(`${i + 1}. ${s.title}`, () => {
      it('is one-stroke drawable from every start star, and from no other star', () => {
        expect(s.edges.length).toBeLessThanOrEqual(MAX_EDGES);
        const starts = startNodes(s);
        expect(starts.length).toBeGreaterThan(0);
        for (const start of starts) {
          const d = solveDraw(s, start);
          expect(d).not.toBeNull();
          // Replay it move by move under the rules: every line exactly once (par = lines).
          expect(walk(s, d!.path).used.length).toBe(s.edges.length);
          expect(allowed(s, d!)).toBe(true);
        }
        for (let n = 0; n < s.nodes.length; n++) if (!starts.includes(n)) expect(solve(s, n)).toBeNull();
        if (!s.arrows?.length && !s.locks?.length) expect([0, 2]).toContain(oddNodes(s).length);
      });

      it('stars sit apart and no line passes over another star', () => {
        expect(minNodeGap(s)).toBeGreaterThanOrEqual(1);
        expect(minClearance(s)).toBeGreaterThanOrEqual(0.85);
        const ids = new Set(s.nodes.map((p) => p.join(',')));
        expect(ids.size).toBe(s.nodes.length);
        for (const [a, b] of s.edges) expect(a).not.toBe(b);
        for (const e of s.arrows ?? []) expect(s.edges[e]).toBeDefined();
        for (const [k, l] of s.locks ?? []) {
          expect(k).not.toBe(l);
          expect(s.edges[k] && s.edges[l]).toBeDefined();
        }
      });

      if (s.arrows?.length || s.locks?.length || s.start !== undefined)
        it('its twist matters: some drawing of the plain picture breaks it', () => {
          expect(plainSolutions(s).some((d) => !allowed(s, d))).toBe(true);
        });

      it('following hints from any state always finishes', () => {
        let seed = i + 7;
        const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
        for (let t = 0; t < 12; t++) {
          // A random scribble (often doomed), then hints only.
          const starts = startNodes(s);
          let d: Draw = t === 0 ? emptyDraw() : { path: [t % 3 ? starts[t % starts.length] : Math.floor(rand() * s.nodes.length)], used: [] };
          for (let k = 0; k < t && d.path.length && !stuck(s, d) && !solved(s, d); k++) {
            const cur = d.path[d.path.length - 1];
            const opts = openEdges(s, d.used, cur);
            if (!opts.length) break;
            const e = opts[Math.floor(rand() * opts.length)];
            d = { path: [...d.path, other(s.edges[e], cur)], used: [...d.used, e] };
          }
          for (let k = 0; k < 200 && !solved(s, d); k++) {
            const h = hint(s, d);
            if (h.kind === 'start') d = { path: [h.nodes[0]], used: [] };
            else if (h.kind === 'edge') d = step(s, { path: d.path.slice(0, d.path.length - h.back), used: d.used.slice(0, d.used.length - h.back) }, h.to, h.edge)!;
          }
          expect(solved(s, d)).toBe(true);
        }
      });
    });
  }

  it('each chapter brings one new idea', () => {
    expect(byCh(0).concat(byCh(1)).some((s) => hasDouble(s) || s.arrows || s.locks)).toBe(false);
    for (const s of byCh(2)) expect(hasDouble(s)).toBe(true);
    for (const s of byCh(3)) expect(s.arrows?.length).toBeGreaterThan(0);
    for (const s of byCh(4)) expect(s.locks?.length).toBeGreaterThan(0);
    expect(byCh(5).some((s) => s.start !== undefined)).toBe(true);
    // The first stage of a new idea explains it.
    for (const c of [2, 3, 4]) expect(byCh(c)[0].tip).toBeTruthy();
    for (const s of stages) if (s.start !== undefined) expect(s.tip).toContain('🚀');
  });

  it('gets harder little by little', () => {
    const lines = [0, 1, 2, 3, 4, 5].map((c) => avg(byCh(c).map((s) => s.edges.length)));
    const traps = [0, 1, 2, 3, 4, 5].map((c) => avg(byCh(c).map((s) => trapRate(s))));
    expect(lines[0]).toBeLessThan(lines[1]);
    expect(lines[1]).toBeLessThan(lines[2]);
    expect(lines[5]).toBe(Math.max(...lines));
    expect(traps[0]).toBeLessThan(traps[1]);
    expect(traps[1]).toBeLessThan(traps[2]);
    expect(traps[3]).toBeLessThan(traps[4]);
    expect(traps[5]).toBe(Math.max(...traps));
    // No sudden wall: a chapter's first stage is never harder than the last chapter's average by much.
    for (let c = 1; c < 6; c++) expect(trapRate(byCh(c)[0])).toBeLessThan(traps[c - 1] + 0.15);
    // The very first stages cannot be failed (from the right start), so the rule is learned first.
    expect(trapRate(stages[0])).toBe(0);
    expect(trapRate(stages[1])).toBe(0);
    for (const s of byCh(0)) expect(s.tip).toBeTruthy();
  });
});
