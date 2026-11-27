import type { LabStars } from '../../types';

/**
 * 섬 다리 놓기: pure rules + logic solver (no React, checked by vitest).
 * A puzzle is a grid of rows; a digit is an island that wants exactly that many bridges,
 * '.' is water. Bridges run straight (row or column) between two islands with only water
 * between them, 1 or 2 per pair, never cross, and all islands must end up connected.
 */
export interface Island {
  id: number;
  r: number;
  c: number;
  n: number;
}

export interface Edge {
  id: number;
  /** Island ids; `a` is left/top of `b`. */
  a: number;
  b: number;
  horiz: boolean;
  /** Water cells the bridge passes over (r * w + c). */
  cells: number[];
}

export interface Puzzle {
  w: number;
  h: number;
  islands: Island[];
  edges: Edge[];
  /** Edge ids each edge would cross. */
  crosses: number[][];
  /** Edge ids touching each island. */
  byIsland: number[][];
  /** Island id at a cell, or -1. */
  at: number[];
}

/** Bridges per edge (0, 1 or 2). */
export type Counts = number[];

export function parse(rows: readonly string[]): Puzzle {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const islands: Island[] = [];
  const at = Array(w * h).fill(-1);
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch >= '1' && ch <= '8') {
        at[r * w + c] = islands.length;
        islands.push({ id: islands.length, r, c, n: Number(ch) });
      }
    }),
  );
  const edges: Edge[] = [];
  for (const isl of islands) {
    for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
      const cells: number[] = [];
      let r = isl.r + dr;
      let c = isl.c + dc;
      while (r < h && c < w && at[r * w + c] < 0) {
        cells.push(r * w + c);
        r += dr;
        c += dc;
      }
      if (r < h && c < w) edges.push({ id: edges.length, a: isl.id, b: at[r * w + c], horiz: dc === 1, cells });
    }
  }
  const crosses = edges.map((e) =>
    edges.filter((f) => f.horiz !== e.horiz && f.cells.some((x) => e.cells.includes(x))).map((f) => f.id),
  );
  const byIsland = islands.map((i) => edges.filter((e) => e.a === i.id || e.b === i.id).map((e) => e.id));
  return { w, h, islands, edges, crosses, byIsland, at };
}

export const empty = (p: Puzzle): Counts => p.edges.map(() => 0);

export const other = (e: Edge, i: number) => (e.a === i ? e.b : e.a);

export const degree = (p: Puzzle, counts: Counts, i: number) => p.byIsland[i].reduce((s, e) => s + counts[e], 0);

/** The edge joining two islands, or -1 when they cannot be joined. */
export const edgeBetween = (p: Puzzle, i: number, j: number) => p.byIsland[i].find((e) => other(p.edges[e], i) === j) ?? -1;

/** A built bridge this edge would cross, or -1. */
export const blockerOf = (p: Puzzle, counts: Counts, e: number) => p.crosses[e].find((x) => counts[x] > 0) ?? -1;

/**
 * One bridge action on an edge: 0 → 1 → 2 → 0. Returns null when a new bridge would cross
 * an existing one (counts unchanged).
 */
export function cycle(p: Puzzle, counts: Counts, e: number): Counts | null {
  if (counts[e] === 0 && blockerOf(p, counts, e) >= 0) return null;
  const next = counts.slice();
  next[e] = (counts[e] + 1) % 3;
  return next;
}

/** True when the islands joined by built bridges form one group. */
export function connected(p: Puzzle, counts: Counts): boolean {
  if (p.islands.length === 0) return true;
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const i = stack.pop()!;
    for (const e of p.byIsland[i]) {
      if (counts[e] === 0) continue;
      const j = other(p.edges[e], i);
      if (!seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  return seen.size === p.islands.length;
}

export const solved = (p: Puzzle, counts: Counts) =>
  p.islands.every((i) => degree(p, counts, i.id) === i.n) &&
  p.edges.every((e) => counts[e.id] === 0 || blockerOf(p, counts, e.id) < 0) &&
  connected(p, counts);

/** Total bridges in the answer = the fewest bridge actions that solve it. */
export const par = (p: Puzzle) => p.islands.reduce((s, i) => s + i.n, 0) / 2;

/** ★★★ without hints within par + 2 actions; ★★ with at most one hint and par × 2 + 2 actions; ★ otherwise. */
export function starsFor(p: Puzzle, actions: number, hints: number): LabStars {
  const best = par(p);
  if (hints === 0 && actions <= best + 2) return 3;
  if (hints <= 1 && actions <= best * 2 + 2) return 2;
  return 1;
}

// ---------------------------------------------------------------- logic solver

export interface Deduction {
  lo: number[];
  hi: number[];
  ok: boolean;
  /** Edges in the order their lower bound first rose (the "next step" order). */
  steps: number[];
}

/** Bounds every edge starts with: up to 2, never more than either island can take. */
export const initialHi = (p: Puzzle) =>
  p.edges.map((e) => Math.min(2, p.islands[e.a].n, p.islands[e.b].n));

/** Component of island `start` through edges with lo > 0. */
function component(p: Puzzle, lo: number[], start: number): Set<number> {
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const i = stack.pop()!;
    for (const e of p.byIsland[i]) {
      if (lo[e] === 0) continue;
      const j = other(p.edges[e], i);
      if (!seen.has(j)) {
        seen.add(j);
        stack.push(j);
      }
    }
  }
  return seen;
}

/**
 * Forced-move logic only (what a careful child can do without guessing):
 *  1. an island's bridges: each edge needs at least n − (what all other edges can give),
 *     and can take at most n − (what the other edges already have);
 *  2. a bridge blocks every edge it would cross;
 *  3. no closed group: an edge may not finish a group of full islands that is not everyone;
 *  4. a group (not everyone) with only one way out must use it.
 */
export function deduce(p: Puzzle, lo0?: number[], hi0?: number[]): Deduction {
  const lo = lo0 ? lo0.slice() : empty(p);
  const hi = hi0 ? hi0.slice() : initialHi(p);
  const steps: number[] = [];
  const N = p.islands.length;
  const raise = (e: number, v: number) => {
    if (v > lo[e]) {
      lo[e] = v;
      if (!steps.includes(e)) steps.push(e);
      return true;
    }
    return false;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let e = 0; e < p.edges.length; e++) {
      if (lo[e] > hi[e]) return { lo, hi, ok: false, steps };
      if (lo[e] > 0) for (const x of p.crosses[e]) if (hi[x] > 0) { hi[x] = 0; changed = true; }
    }
    for (const isl of p.islands) {
      const es = p.byIsland[isl.id];
      const sumLo = es.reduce((s, e) => s + lo[e], 0);
      const sumHi = es.reduce((s, e) => s + hi[e], 0);
      if (sumLo > isl.n || sumHi < isl.n) return { lo, hi, ok: false, steps };
      for (const e of es) {
        if (raise(e, isl.n - (sumHi - hi[e]))) changed = true;
        const cap = isl.n - (sumLo - lo[e]);
        if (cap < hi[e]) { hi[e] = cap; changed = true; }
      }
    }
    if (changed) continue;
    // 3. no closed group
    for (let e = 0; e < p.edges.length; e++) {
      if (hi[e] <= lo[e] || hi[e] === 0) continue;
      const t = lo.slice();
      t[e] = hi[e];
      const comp = component(p, t, p.edges[e].a);
      if (comp.size < N && [...comp].every((i) => p.byIsland[i].reduce((s, x) => s + t[x], 0) === p.islands[i].n)) {
        hi[e] -= 1;
        changed = true;
      }
    }
    if (changed) continue;
    // 4. only one way out
    const done = new Set<number>();
    for (let i = 0; i < N; i++) {
      if (done.has(i)) continue;
      const comp = component(p, lo, i);
      comp.forEach((x) => done.add(x));
      if (comp.size === N) break;
      const exits = new Set<number>();
      for (const x of comp) for (const e of p.byIsland[x]) if (hi[e] > 0 && !comp.has(other(p.edges[e], x))) exits.add(e);
      if (exits.size === 0) return { lo, hi, ok: false, steps };
      if (exits.size === 1) {
        const [e] = exits;
        if (raise(e, 1)) changed = true;
      }
    }
  }
  return { lo, hi, ok: true, steps };
}

/** True when the logic rules alone finish the puzzle. */
export function logicSolve(p: Puzzle): Counts | null {
  const d = deduce(p);
  if (!d.ok || d.lo.some((v, e) => v !== d.hi[e])) return null;
  return solved(p, d.lo) ? d.lo : null;
}

/** Counts answers by search (stops at `limit`). */
export function countSolutions(p: Puzzle, limit = 2): number {
  let found = 0;
  const go = (lo: number[], hi: number[]) => {
    if (found >= limit) return;
    const d = deduce(p, lo, hi);
    if (!d.ok) return;
    const open = d.lo.findIndex((v, e) => v < d.hi[e]);
    if (open < 0) {
      if (solved(p, d.lo)) found++;
      return;
    }
    for (let v = d.lo[open]; v <= d.hi[open]; v++) {
      const l = d.lo.slice();
      const hh = d.hi.slice();
      l[open] = v;
      hh[open] = v;
      go(l, hh);
    }
  };
  go(empty(p), initialHi(p));
  return found;
}

// ---------------------------------------------------------------- hint

export type Hint =
  | { kind: 'wrong'; edge: number }
  | { kind: 'add'; edge: number; to: number }
  | { kind: 'none' };

/**
 * One next step: first any bridge that is not in the answer (remove it), otherwise the
 * first bridge the logic rules force from what is on the board now.
 */
export function hintFor(p: Puzzle, answer: Counts, counts: Counts): Hint {
  const wrong = counts.findIndex((v, e) => v > answer[e]);
  if (wrong >= 0) return { kind: 'wrong', edge: wrong };
  const d = deduce(p, counts, initialHi(p));
  const e = d.ok ? d.steps.find((x) => counts[x] < answer[x]) : undefined;
  if (e !== undefined) return { kind: 'add', edge: e, to: counts[e] + 1 };
  const any = counts.findIndex((v, x) => v < answer[x]);
  return any >= 0 ? { kind: 'add', edge: any, to: counts[any] + 1 } : { kind: 'none' };
}
