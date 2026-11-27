import type { LabStars } from '../../types';

/**
 * 섬 다리 놓기: pure rules + logic solver (no React, checked by vitest).
 * A puzzle is a grid of rows: a digit is an island that wants exactly that many bridges,
 * '?' is an island with no number (it only needs to be joined), '#' is a rock, '.' is sea.
 * Bridges run straight (row or column) between two islands with only sea between them
 * (rocks and islands stop a line), 1 or 2 per pair, never cross, and all islands must end
 * up connected.
 */
export interface Island {
  id: number;
  r: number;
  c: number;
  /** Bridges wanted (0 for a '?' island). */
  n: number;
  /** A '?' island: any number of bridges, at least one. */
  q: boolean;
}

export interface Edge {
  id: number;
  /** Island ids; `a` is left/top of `b`. */
  a: number;
  b: number;
  horiz: boolean;
  /** Sea cells the bridge passes over (r * w + c). */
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
  /** Island id at a cell, -2 for a rock, or -1 for sea. */
  at: number[];
  /** Rock cells (r * w + c). */
  rocks: number[];
}

/** Bridges per edge (0, 1 or 2). */
export type Counts = number[];

export const ROCK = -2;

export function parse(rows: readonly string[]): Puzzle {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const islands: Island[] = [];
  const rocks: number[] = [];
  const at = Array(w * h).fill(-1);
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if ((ch >= '1' && ch <= '8') || ch === '?') {
        at[r * w + c] = islands.length;
        islands.push({ id: islands.length, r, c, n: ch === '?' ? 0 : Number(ch), q: ch === '?' });
      } else if (ch === '#') {
        at[r * w + c] = ROCK;
        rocks.push(r * w + c);
      }
    }),
  );
  const edges: Edge[] = [];
  for (const isl of islands) {
    for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
      const cells: number[] = [];
      let r = isl.r + dr;
      let c = isl.c + dc;
      while (r < h && c < w && at[r * w + c] === -1) {
        cells.push(r * w + c);
        r += dr;
        c += dc;
      }
      if (r < h && c < w && at[r * w + c] >= 0) edges.push({ id: edges.length, a: isl.id, b: at[r * w + c], horiz: dc === 1, cells });
    }
  }
  const crosses = edges.map((e) =>
    edges.filter((f) => f.horiz !== e.horiz && f.cells.some((x) => e.cells.includes(x))).map((f) => f.id),
  );
  const byIsland = islands.map((i) => edges.filter((e) => e.a === i.id || e.b === i.id).map((e) => e.id));
  return { w, h, islands, edges, crosses, byIsland, at, rocks };
}

export const empty = (p: Puzzle): Counts => p.edges.map(() => 0);

export const other = (e: Edge, i: number) => (e.a === i ? e.b : e.a);

export const degree = (p: Puzzle, counts: Counts, i: number) => p.byIsland[i].reduce((s, e) => s + counts[e], 0);

/** Island is satisfied: its number is met ('?' islands: at least one bridge). */
export const isFull = (p: Puzzle, counts: Counts, i: number) => {
  const d = degree(p, counts, i);
  return p.islands[i].q ? d > 0 : d === p.islands[i].n;
};

/** Island has more bridges than its number. */
export const isOver = (p: Puzzle, counts: Counts, i: number) => !p.islands[i].q && degree(p, counts, i) > p.islands[i].n;

/** Bridges an island still needs (0 for '?' islands and full or over ones). */
export const left = (p: Puzzle, counts: Counts, i: number) => (p.islands[i].q ? 0 : Math.max(0, p.islands[i].n - degree(p, counts, i)));

/** The edge joining two islands, or -1 when they cannot be joined. */
export const edgeBetween = (p: Puzzle, i: number, j: number) => p.byIsland[i].find((e) => other(p.edges[e], i) === j) ?? -1;

/** A built bridge this edge would cross, or -1. */
export const blockerOf = (p: Puzzle, counts: Counts, e: number) => p.crosses[e].find((x) => counts[x] > 0) ?? -1;

export type AddResult = { counts: Counts } | { blocked: number } | { max: true };

/** Builds one more bridge on an edge (drag or island-to-island tap). */
export function addBridge(p: Puzzle, counts: Counts, e: number): AddResult {
  if (counts[e] >= 2) return { max: true };
  const b = blockerOf(p, counts, e);
  if (b >= 0) return { blocked: b };
  const next = counts.slice();
  next[e] += 1;
  return { counts: next };
}

/** Takes one bridge away (tap on a bridge): 2 → 1 → 0. */
export function removeBridge(counts: Counts, e: number): Counts | null {
  if (counts[e] === 0) return null;
  const next = counts.slice();
  next[e] -= 1;
  return next;
}

/** Component of island `start` through edges with a count above 0. */
function component(p: Puzzle, lo: readonly number[], start: number): Set<number> {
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

/** Island groups joined by built bridges, largest first. */
export function groups(p: Puzzle, counts: Counts): number[][] {
  const seen = new Set<number>();
  const out: number[][] = [];
  for (const isl of p.islands) {
    if (seen.has(isl.id)) continue;
    const g = [...component(p, counts, isl.id)];
    g.forEach((i) => seen.add(i));
    out.push(g);
  }
  return out.sort((a, b) => b.length - a.length);
}

/** True when the islands joined by built bridges form one group. */
export const connected = (p: Puzzle, counts: Counts) => p.islands.length === 0 || component(p, counts, 0).size === p.islands.length;

export const solved = (p: Puzzle, counts: Counts) =>
  p.islands.every((i) => (i.q ? degree(p, counts, i.id) > 0 || p.islands.length === 1 : degree(p, counts, i.id) === i.n)) &&
  p.edges.every((e) => counts[e.id] === 0 || blockerOf(p, counts, e.id) < 0) &&
  connected(p, counts);

/**
 * Every island full, no crossing, but not one group: the "split" dead end the screen
 * explains. Returns the groups (largest first) or null.
 */
export function splitGroups(p: Puzzle, counts: Counts): number[][] | null {
  if (!p.islands.every((i) => isFull(p, counts, i.id))) return null;
  const g = groups(p, counts);
  return g.length > 1 ? g : null;
}

/** Total bridges in an answer (the fewest bridge actions that build it). */
export const total = (counts: Counts) => counts.reduce((s, v) => s + v, 0);

/**
 * Stars count help, not mistakes: fixing a wrong bridge never costs a star.
 * ★★★ with no hints, ★★ with one or two, ★ with more.
 */
export function starsFor(hints: number): LabStars {
  if (hints === 0) return 3;
  if (hints <= 2) return 2;
  return 1;
}

// ---------------------------------------------------------------- logic solver

/** Why a step is forced (shown with the hint). */
export type Why = 'only' | 'all' | 'need' | 'closed' | 'exit';

export interface Deduction {
  lo: number[];
  hi: number[];
  ok: boolean;
  /** Edges in the order their lower bound first rose (the "next step" order). */
  steps: number[];
  /** The reason for each step's first rise. */
  why: Record<number, Why>;
  /** Passes where only the harder rules (no closed group, one way out) made progress. */
  hard: number;
}

/** Bounds every edge starts with: up to 2, never more than either island can take. */
export const initialHi = (p: Puzzle) =>
  p.edges.map((e) => {
    const A = p.islands[e.a];
    const B = p.islands[e.b];
    return Math.min(2, A.q ? 2 : A.n, B.q ? 2 : B.n);
  });

/**
 * Forced-move logic only (what a careful child can do without guessing):
 *  1. an island's bridges: each edge needs at least n − (what all other edges can give),
 *     and can take at most n − (what the other edges already have);
 *  2. a bridge blocks every edge it would cross;
 *  3. no closed group: an edge may not finish a group of full islands that is not everyone
 *     (a '?' island counts as full only when none of its lines can take more);
 *  4. a group (not everyone) with only one way out must use it.
 */
export function deduce(p: Puzzle, lo0?: readonly number[], hi0?: readonly number[]): Deduction {
  const lo = lo0 ? lo0.slice() : empty(p);
  const hi = hi0 ? hi0.slice() : initialHi(p);
  const steps: number[] = [];
  const why: Record<number, Why> = {};
  const cut = new Set<number>();
  const N = p.islands.length;
  let hard = 0;
  const fail = () => ({ lo, hi, ok: false, steps, why, hard });
  const raise = (e: number, v: number, w: Why) => {
    if (v > lo[e]) {
      lo[e] = v;
      if (!steps.includes(e)) {
        steps.push(e);
        why[e] = w;
      }
      return true;
    }
    return false;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (let e = 0; e < p.edges.length; e++) {
      if (lo[e] > hi[e]) return fail();
      if (lo[e] > 0) for (const x of p.crosses[e]) if (hi[x] > 0) { hi[x] = 0; changed = true; }
    }
    for (const isl of p.islands) {
      const es = p.byIsland[isl.id];
      const sumLo = es.reduce((s, e) => s + lo[e], 0);
      const sumHi = es.reduce((s, e) => s + hi[e], 0);
      if (isl.q) {
        if (N > 1 && sumHi === 0) return fail();
        continue;
      }
      if (sumLo > isl.n || sumHi < isl.n) return fail();
      const open = es.filter((e) => hi[e] > 0).length;
      for (const e of es) {
        const w: Why = open === 1 ? 'only' : es.some((x) => x !== e && cut.has(x)) ? 'closed' : sumHi === isl.n ? 'all' : 'need';
        if (raise(e, isl.n - (sumHi - hi[e]), w)) changed = true;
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
      const closed = (i: number) =>
        p.islands[i].q ? p.byIsland[i].every((x) => t[x] >= hi[x]) : p.byIsland[i].reduce((s, x) => s + t[x], 0) === p.islands[i].n;
      if (comp.size < N && [...comp].every(closed)) {
        hi[e] -= 1;
        cut.add(e);
        changed = true;
      }
    }
    if (changed) { hard++; continue; }
    // 4. only one way out
    const done = new Set<number>();
    for (let i = 0; i < N; i++) {
      if (done.has(i)) continue;
      const comp = component(p, lo, i);
      comp.forEach((x) => done.add(x));
      if (comp.size === N) break;
      const exits = new Set<number>();
      for (const x of comp) for (const e of p.byIsland[x]) if (hi[e] > 0 && !comp.has(other(p.edges[e], x))) exits.add(e);
      if (exits.size === 0) return fail();
      if (exits.size === 1) {
        const [e] = exits;
        if (raise(e, 1, 'exit')) changed = true;
      }
    }
    if (changed) hard++;
  }
  return { lo, hi, ok: true, steps, why, hard };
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

/**
 * How hard a stage is for a child: islands to fill, plus extra weight for each pass that
 * needed the harder rules (no closed group, one way out) and for '?' islands.
 */
export function difficulty(p: Puzzle): number {
  const d = deduce(p);
  return p.islands.length + p.islands.filter((i) => i.q).length + d.hard * 3;
}

// ---------------------------------------------------------------- hint

export type Hint =
  | { kind: 'wrong'; edge: number; keep: number }
  | { kind: 'add'; edge: number; to: number; why?: Why }
  | { kind: 'none' };

/**
 * One next step: first any bridge that is more than the answer (take some away), otherwise
 * the first bridge the logic rules force from what is on the board now.
 */
export function hintFor(p: Puzzle, answer: Counts, counts: Counts): Hint {
  const wrong = counts.findIndex((v, e) => v > answer[e]);
  if (wrong >= 0) return { kind: 'wrong', edge: wrong, keep: answer[wrong] };
  const d = deduce(p, counts, initialHi(p));
  const e = d.ok ? d.steps.find((x) => counts[x] < answer[x]) : undefined;
  if (e !== undefined) return { kind: 'add', edge: e, to: counts[e] + 1, why: d.why[e] };
  const any = counts.findIndex((v, x) => v < answer[x]);
  return any >= 0 ? { kind: 'add', edge: any, to: counts[any] + 1 } : { kind: 'none' };
}

/** A hint still applies while the board has not done what it asked. */
export const hintLive = (h: Hint, counts: Counts) =>
  h.kind === 'wrong' ? counts[h.edge] > h.keep : h.kind === 'add' ? counts[h.edge] < h.to : false;

/** Same key = same advice (showing it again is free). */
export const hintKey = (h: Hint) => (h.kind === 'none' ? 'none' : `${h.kind}:${h.edge}:${h.kind === 'add' ? h.to : h.keep}`);

/** Short Korean hint text (fits one line on a 344px phone). */
export function hintText(h: Hint, count: number): string {
  if (h.kind === 'wrong') {
    if (h.keep === 1) return '다리 하나만! 다리를 눌러요';
    return count === 2 ? '이 다리는 빼요! 두 번 눌러요' : '이 다리는 빼요! 다리를 눌러요';
  }
  if (h.kind === 'none') return '';
  switch (h.why) {
    case 'only': return '이 섬은 갈 곳이 여기뿐이에요';
    case 'all': return h.to === 2 ? '꽉 채워야 해요. 두 줄!' : '모든 쪽에 다리가 있어야 해요';
    case 'need': return h.to === 2 ? '여기도 두 줄이 필요해요' : '다른 쪽만으로는 모자라요';
    case 'closed': return '갇히면 안 돼요. 이쪽으로!';
    case 'exit': return '여기로 이어야 모두 만나요';
    default: return h.to === 2 ? '여기에 다리를 하나 더!' : '여기에 다리를 놓아 봐요';
  }
}

/**
 * A walk over the built bridges that visits every island (depth first, coming back the
 * same way), as island ids. Used for the little train on the clear screen.
 */
export function tour(p: Puzzle, counts: Counts): number[] {
  if (!p.islands.length) return [];
  const out = [0];
  const seen = new Set([0]);
  const go = (i: number) => {
    for (const e of p.byIsland[i]) {
      if (counts[e] === 0) continue;
      const j = other(p.edges[e], i);
      if (seen.has(j)) continue;
      seen.add(j);
      out.push(j);
      go(j);
      out.push(i);
    }
  };
  go(0);
  return out;
}
