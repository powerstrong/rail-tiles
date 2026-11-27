import type { LabStars } from '../../types';

/**
 * 한붓 별자리: draw every line of a constellation exactly once without lifting the finger
 * (an Euler path). Pure rules + solver, React-free so vitest can check every stage.
 *
 * A graph may have two lines between the same pair of stars ("double lines"); they are
 * separate edges and the player must draw both.
 */
export type Pt = readonly [number, number];
export type Edge = readonly [number, number];

export interface Graph {
  nodes: readonly Pt[];
  edges: readonly Edge[];
}

/** One drawing attempt. `path` is the visited stars (empty before the first star is touched). */
export interface Draw {
  path: number[];
  /** Edge indices in the order they were drawn. */
  used: number[];
}

export const emptyDraw = (): Draw => ({ path: [], used: [] });

export function degrees(g: Graph, skip: ReadonlySet<number> = new Set()): number[] {
  const d = g.nodes.map(() => 0);
  g.edges.forEach(([a, b], i) => {
    if (skip.has(i)) return;
    d[a]++;
    d[b]++;
  });
  return d;
}

export const oddNodes = (g: Graph) => degrees(g).flatMap((d, i) => (d % 2 ? [i] : []));

/** Stars a whole drawing can start from: the two odd stars, or any star when all are even. */
export function startNodes(g: Graph): number[] {
  const odd = oddNodes(g);
  return odd.length ? odd : g.nodes.map((_, i) => i);
}

/** Edges still to draw that touch `node`. */
export function openEdges(g: Graph, used: readonly number[], node: number): number[] {
  const u = new Set(used);
  const out: number[] = [];
  g.edges.forEach(([a, b], i) => {
    if (!u.has(i) && (a === node || b === node)) out.push(i);
  });
  return out;
}

const other = (e: Edge, n: number) => (e[0] === n ? e[1] : e[0]);

/** An open edge between the current star and `to`, or -1. */
export function edgeTo(g: Graph, d: Draw, to: number): number {
  if (!d.path.length) return -1;
  const cur = d.path[d.path.length - 1];
  return openEdges(g, d.used, cur).find((i) => other(g.edges[i], cur) === to) ?? -1;
}

export function step(g: Graph, d: Draw, to: number): Draw | null {
  const e = edgeTo(g, d, to);
  if (e < 0) return null;
  return { path: [...d.path, to], used: [...d.used, e] };
}

export const solved = (g: Graph, d: Draw) => d.used.length === g.edges.length;

/** Started, lines remain, but the current star has none left: the try failed. */
export const stuck = (g: Graph, d: Draw) => d.path.length > 0 && !solved(g, d) && openEdges(g, d.used, d.path[d.path.length - 1]).length === 0;

/**
 * Can the rest still be drawn in one stroke from `from`? (Euler's rule on the lines left:
 * they must be connected and include `from`, with 0 odd stars, or 2 odd stars one of which is `from`.)
 */
export function completable(g: Graph, used: readonly number[], from: number): boolean {
  const skip = new Set(used);
  const left = g.edges.length - skip.size;
  if (left === 0) return true;
  const deg = degrees(g, skip);
  if (deg[from] === 0) return false;
  const odd = deg.flatMap((x, i) => (x % 2 ? [i] : []));
  if (odd.length > 2 || (odd.length === 2 && !odd.includes(from))) return false;
  // Connected: every remaining edge reachable from `from`.
  const seen = new Set([from]);
  const stack = [from];
  while (stack.length) {
    const n = stack.pop()!;
    for (const i of openEdges(g, used, n)) {
      const m = other(g.edges[i], n);
      if (!seen.has(m)) {
        seen.add(m);
        stack.push(m);
      }
    }
  }
  return g.edges.every(([a], i) => skip.has(i) || seen.has(a));
}

/** Is this attempt still on a winning track? (No start yet counts as fine.) */
export const onTrack = (g: Graph, d: Draw) => !d.path.length || completable(g, d.used, d.path[d.path.length - 1]);

/** One full solution as a star sequence (Fleury's rule), starting at `start` if given. */
export function solve(g: Graph, start?: number): number[] | null {
  const s = start ?? startNodes(g)[0];
  if (!completable(g, [], s)) return null;
  let d: Draw = { path: [s], used: [] };
  while (!solved(g, d)) {
    const cur = d.path[d.path.length - 1];
    const e = openEdges(g, d.used, cur).find((i) => completable(g, [...d.used, i], other(g.edges[i], cur)));
    if (e === undefined) return null;
    d = { path: [...d.path, other(g.edges[e], cur)], used: [...d.used, e] };
  }
  return d.path;
}

export type Hint =
  | { kind: 'start'; nodes: number[] }
  | { kind: 'edge'; from: number; to: number; edge: number; back: number }
  | { kind: 'none' };

/**
 * One next step. Before starting: the stars to start from. While drawing: the next safe line.
 * If the attempt can no longer be finished, `back` says how many lines to undo first
 * (back to the last moment it could), then the safe line from there.
 */
export function hint(g: Graph, d: Draw): Hint {
  if (solved(g, d)) return { kind: 'none' };
  if (!d.path.length) return { kind: 'start', nodes: startNodes(g) };
  let k = d.used.length;
  while (k > 0 && !completable(g, d.used.slice(0, k), d.path[k])) k--;
  const used = d.used.slice(0, k);
  const cur = d.path[k];
  if (!completable(g, used, cur)) return { kind: 'start', nodes: startNodes(g) };
  const e = openEdges(g, used, cur).find((i) => completable(g, [...used, i], other(g.edges[i], cur)))!;
  return { kind: 'edge', from: cur, to: other(g.edges[e], cur), edge: e, back: d.used.length - k };
}

/**
 * Every line is always drawn exactly once, so the stroke count is fixed (par = edges).
 * Stars count the slips instead: failed tries (stuck or restarted after drawing) plus hints.
 * ★★★ with none, ★★ with one or two, ★ otherwise.
 */
export function starsFor(slips: number): LabStars {
  return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}

// ---- checks used by the tests (and handy when designing stages)

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Distance from p to the segment a-b. */
export function segDist(p: Pt, a: Pt, b: Pt): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}

export function minNodeGap(g: Graph): number {
  let m = Infinity;
  for (let i = 0; i < g.nodes.length; i++) for (let j = i + 1; j < g.nodes.length; j++) m = Math.min(m, dist(g.nodes[i], g.nodes[j]));
  return m;
}

/** The smallest distance from a star to a line that does not end at it (so lines never look like they pass through a star). */
export function minClearance(g: Graph): number {
  let m = Infinity;
  g.nodes.forEach((p, n) =>
    g.edges.forEach(([a, b]) => {
      if (a !== n && b !== n) m = Math.min(m, segDist(p, g.nodes[a], g.nodes[b]));
    }),
  );
  return m;
}

/** How often a random scribbler (who picks any open line) gets stuck, from a fair start star. Difficulty feel. */
export function trapRate(g: Graph, tries = 400, seed = 1): number {
  let s = seed;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const starts = startNodes(g);
  let fails = 0;
  for (let t = 0; t < tries; t++) {
    let d: Draw = { path: [starts[Math.floor(rand() * starts.length)]], used: [] };
    while (!solved(g, d) && !stuck(g, d)) {
      const cur = d.path[d.path.length - 1];
      const opts = openEdges(g, d.used, cur);
      const e = opts[Math.floor(rand() * opts.length)];
      d = { path: [...d.path, other(g.edges[e], cur)], used: [...d.used, e] };
    }
    if (!solved(g, d)) fails++;
  }
  return fails / tries;
}

export function bounds(g: Graph) {
  const xs = g.nodes.map((p) => p[0]);
  const ys = g.nodes.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}
