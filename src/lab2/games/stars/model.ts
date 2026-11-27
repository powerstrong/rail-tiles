import type { LabStars } from '../../types';

/**
 * 한붓 별자리: draw every line of a constellation exactly once without lifting the finger
 * (an Euler path). Pure rules + solver, React-free so vitest can check every stage.
 *
 * Twists a graph may carry:
 *  - double lines: two lines between the same pair of stars (separate edges, both must be drawn);
 *  - arrows: one-way lines, drawn only from their first star to their second;
 *  - locks: a locked line opens only after its key line has been drawn;
 *  - a fixed start star (🚀): every drawing starts there.
 * Plain graphs use Euler's rule (fast); graphs with arrows or locks use a memoised search.
 */
export type Pt = readonly [number, number];
export type Edge = readonly [number, number];

export interface Graph {
  nodes: readonly Pt[];
  edges: readonly Edge[];
  /** Edge indices that are one-way, from edges[i][0] to edges[i][1]. */
  arrows?: readonly number[];
  /** [key edge, locked edge]: the locked edge can be drawn only after the key edge. */
  locks?: readonly (readonly [number, number])[];
  /** The star every drawing must start from. */
  start?: number;
}

/** One drawing attempt. `path` is the visited stars (empty before the first star is touched). */
export interface Draw {
  path: number[];
  /** Edge indices in the order they were drawn. */
  used: number[];
}

export const emptyDraw = (): Draw => ({ path: [], used: [] });

/** Graphs searched by the general solver are limited to 30 lines (a bit mask per state). */
export const MAX_EDGES = 30;

export const isArrow = (g: Graph, i: number) => !!g.arrows?.includes(i);
/** The key edge that opens edge i, or -1 if i is not locked. */
export const keyOf = (g: Graph, i: number) => g.locks?.find(([, l]) => l === i)?.[0] ?? -1;
export const isKey = (g: Graph, i: number) => !!g.locks?.some(([k]) => k === i);
const plain = (g: Graph) => !g.arrows?.length && !g.locks?.length;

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

export const other = (e: Edge, n: number) => (e[0] === n ? e[1] : e[0]);

/** Can edge i be drawn now from `node` (not drawn yet, touches it, the right way, unlocked)? */
function drawable(g: Graph, u: ReadonlySet<number>, i: number, node: number): boolean {
  const [a, b] = g.edges[i];
  if (u.has(i) || (a !== node && b !== node)) return false;
  if (isArrow(g, i) && a !== node) return false;
  const k = keyOf(g, i);
  return k < 0 || u.has(k);
}

/** Edges that can be drawn next from `node`. */
export function openEdges(g: Graph, used: readonly number[], node: number): number[] {
  const u = new Set(used);
  const out: number[] = [];
  g.edges.forEach((_, i) => {
    if (drawable(g, u, i, node)) out.push(i);
  });
  return out;
}

/** Why the current star cannot go to `to`: a one-way line, a locked line, already drawn, or no line at all. */
export function blockedBy(g: Graph, d: Draw, to: number): 'arrow' | 'lock' | 'used' | 'none' {
  if (!d.path.length) return 'none';
  const cur = d.path[d.path.length - 1];
  const u = new Set(d.used);
  const between = g.edges.flatMap((e, i) => ((e[0] === cur && e[1] === to) || (e[1] === cur && e[0] === to) ? [i] : []));
  const fresh = between.filter((i) => !u.has(i));
  if (!between.length) return 'none';
  if (!fresh.length) return 'used';
  if (fresh.some((i) => keyOf(g, i) >= 0 && !u.has(keyOf(g, i)))) return 'lock';
  return 'arrow';
}

/** The open edges between the current star and `to`. */
export function edgesTo(g: Graph, d: Draw, to: number): number[] {
  if (!d.path.length) return [];
  const cur = d.path[d.path.length - 1];
  return openEdges(g, d.used, cur).filter((i) => other(g.edges[i], cur) === to);
}

/** Draw a line to `to` (along `via` when there are two lines to choose from). */
export function step(g: Graph, d: Draw, to: number, via?: number): Draw | null {
  const opts = edgesTo(g, d, to);
  const e = via !== undefined && opts.includes(via) ? via : opts[0];
  if (e === undefined) return null;
  return { path: [...d.path, to], used: [...d.used, e] };
}

export const solved = (g: Graph, d: Draw) => d.used.length === g.edges.length;

/** Lines drawn, lines remain, but the current star has none it can draw: the try failed. */
export const stuck = (g: Graph, d: Draw) => d.used.length > 0 && !solved(g, d) && openEdges(g, d.used, d.path[d.path.length - 1]).length === 0;

/** Every remaining line reachable from `from` (ignoring arrows), and `from` touches one. */
function connected(g: Graph, skip: ReadonlySet<number>, from: number): boolean {
  const seen = new Set([from]);
  const stack = [from];
  let touches = false;
  while (stack.length) {
    const n = stack.pop()!;
    g.edges.forEach(([a, b], i) => {
      if (skip.has(i) || (a !== n && b !== n)) return;
      if (n === from) touches = true;
      const m = a === n ? b : a;
      if (!seen.has(m)) {
        seen.add(m);
        stack.push(m);
      }
    });
  }
  return touches && g.edges.every(([a], i) => skip.has(i) || seen.has(a));
}

const memo = new WeakMap<Graph, Map<number, boolean>>();

/** Memoised search for graphs with arrows or locks: can the lines not in `mask` be drawn from `from`? */
function search(g: Graph, mask: number, from: number): boolean {
  const full = 2 ** g.edges.length - 1;
  if (mask === full) return true;
  let cache = memo.get(g);
  if (!cache) memo.set(g, (cache = new Map()));
  const key = mask * 64 + from;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const u = new Set<number>();
  for (let i = 0; i < g.edges.length; i++) if ((mask >>> i) & 1) u.add(i);
  let ok = false;
  if (connected(g, u, from)) {
    for (let i = 0; i < g.edges.length && !ok; i++) {
      if (drawable(g, u, i, from)) ok = search(g, (mask | (1 << i)) >>> 0, other(g.edges[i], from));
    }
  }
  cache.set(key, ok);
  return ok;
}

/** Can the rest still be drawn in one stroke from `from`, having drawn `used`? */
export function completable(g: Graph, used: readonly number[], from: number): boolean {
  if (g.start !== undefined && !used.length && from !== g.start) return false;
  const skip = new Set(used);
  if (skip.size === g.edges.length) return true;
  if (!plain(g)) {
    if (g.edges.length > MAX_EDGES) throw new Error('too many lines for the search');
    let mask = 0;
    for (const i of skip) mask = (mask | (1 << i)) >>> 0;
    return search(g, mask, from);
  }
  // Euler's rule on the lines left: connected and including `from`, with 0 odd stars or 2 of which `from` is one.
  const deg = degrees(g, skip);
  if (deg[from] === 0) return false;
  const odd = deg.flatMap((x, i) => (x % 2 ? [i] : []));
  if (odd.length > 2 || (odd.length === 2 && !odd.includes(from))) return false;
  return connected(g, skip, from);
}

/** Stars a whole drawing can start from. */
export function startNodes(g: Graph): number[] {
  if (g.start !== undefined) return [g.start];
  if (plain(g)) {
    const odd = oddNodes(g);
    return odd.length ? odd : g.nodes.map((_, i) => i);
  }
  return g.nodes.flatMap((_, i) => (completable(g, [], i) ? [i] : []));
}

/** Is this attempt still on a winning track? (No start yet counts as fine.) */
export const onTrack = (g: Graph, d: Draw) => !d.path.length || completable(g, d.used, d.path[d.path.length - 1]);

/** One full solution (a safe line at every step), starting at `start` if given. */
export function solveDraw(g: Graph, start?: number): Draw | null {
  const s = start ?? startNodes(g)[0];
  if (s === undefined || !completable(g, [], s)) return null;
  let d: Draw = { path: [s], used: [] };
  while (!solved(g, d)) {
    const cur = d.path[d.path.length - 1];
    const e = openEdges(g, d.used, cur).find((i) => completable(g, [...d.used, i], other(g.edges[i], cur)));
    if (e === undefined) return null;
    d = { path: [...d.path, other(g.edges[e], cur)], used: [...d.used, e] };
  }
  return d;
}

/** One full solution as a star sequence. */
export const solve = (g: Graph, start?: number): number[] | null => solveDraw(g, start)?.path ?? null;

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

/** Undo one line; from a lone start star, back to nothing. */
export function undoLine(d: Draw): Draw {
  if (d.used.length) return { path: d.path.slice(0, -1), used: d.used.slice(0, -1) };
  return emptyDraw();
}

/**
 * Every line is always drawn exactly once, so the stroke count is fixed (par = edges).
 * Stars count the slips instead: tries that got stuck (or were given up while doomed) and
 * line hints. One slip is forgiven: ★★★ with 0-1, ★★ with 2-3, ★ otherwise.
 */
export function starsFor(slips: number): LabStars {
  return slips <= 1 ? 3 : slips <= 3 ? 2 : 1;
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

/** How many pairs of straight lines cross (not at a shared star). */
export function crossings(g: Graph): number {
  const o = (a: Pt, b: Pt, c: Pt) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  let n = 0;
  for (let i = 0; i < g.edges.length; i++)
    for (let j = i + 1; j < g.edges.length; j++) {
      const [a, b] = g.edges[i];
      const [c, e] = g.edges[j];
      if (new Set([a, b, c, e]).size < 4) continue;
      const [p, q, r, s] = [g.nodes[a], g.nodes[b], g.nodes[c], g.nodes[e]];
      if (o(p, q, r) * o(p, q, s) < 0 && o(r, s, p) * o(r, s, q) < 0) n++;
    }
  return n;
}

/** How often a random scribbler (who picks any line it may draw) gets stuck, from a fair start star. Difficulty feel. */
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
