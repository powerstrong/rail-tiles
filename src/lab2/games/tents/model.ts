import type { LabStars } from '../../types';

/**
 * 숲속 캠핑 (tents): pure rules, a step-by-step logic solver (for hints and for checking that
 * every stage needs no guessing), a full solution counter (uniqueness) and a generator.
 * React-free so vitest and the generation script can use it.
 *
 * Rules: every tree gets exactly one tent right next to it (up/down/left/right), tents never
 * touch each other (not even diagonally), and the number beside each row/column says how
 * many tents are in that line.
 */

/** What the player put on a cell: nothing yet, a grass mark (X) or a tent. */
export type Mark = 0 | 1 | 2;
export const EMPTY: Mark = 0;
export const GRASS: Mark = 1;
export const TENT: Mark = 2;

export interface Puzzle {
  rows: number;
  cols: number;
  tree: boolean[];
  /** The (unique) answer: where the tents are. */
  answer: boolean[];
  rowClues: number[];
  colClues: number[];
}

/** Parses rows of 'T' (tree), 'A' (tent in the answer) and '.' (grass). */
export function parse(lines: readonly string[]): Puzzle {
  const rows = lines.length;
  const cols = lines[0].length;
  const tree: boolean[] = [];
  const answer: boolean[] = [];
  for (const line of lines) {
    if (line.length !== cols) throw new Error(`ragged puzzle row: ${line}`);
    for (const ch of line) {
      tree.push(ch === 'T');
      answer.push(ch === 'A');
    }
  }
  const rowClues = Array.from({ length: rows }, (_, r) => answer.slice(r * cols, r * cols + cols).filter(Boolean).length);
  const colClues = Array.from({ length: cols }, (_, c) => lines.filter((l) => l[c] === 'A').length);
  return { rows, cols, tree, answer, rowClues, colClues };
}

export function format(p: Pick<Puzzle, 'rows' | 'cols' | 'tree' | 'answer'>): string[] {
  return Array.from({ length: p.rows }, (_, r) =>
    Array.from({ length: p.cols }, (_, c) => (p.tree[r * p.cols + c] ? 'T' : p.answer[r * p.cols + c] ? 'A' : '.')).join(''),
  );
}

/** Up, down, left, right neighbours. */
export function orth(p: { rows: number; cols: number }, i: number): number[] {
  const r = Math.floor(i / p.cols);
  const c = i % p.cols;
  const out: number[] = [];
  if (r > 0) out.push(i - p.cols);
  if (r < p.rows - 1) out.push(i + p.cols);
  if (c > 0) out.push(i - 1);
  if (c < p.cols - 1) out.push(i + 1);
  return out;
}

/** All eight surrounding cells. */
export function around(p: { rows: number; cols: number }, i: number): number[] {
  const r = Math.floor(i / p.cols);
  const c = i % p.cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < p.rows && cc >= 0 && cc < p.cols) out.push(rr * p.cols + cc);
    }
  return out;
}

export const rowCells = (p: Puzzle, r: number) => Array.from({ length: p.cols }, (_, c) => r * p.cols + c);
export const colCells = (p: Puzzle, c: number) => Array.from({ length: p.rows }, (_, r) => r * p.cols + c);

/** Is there a way to give every tree its own neighbouring tent (and every tent a tree)? */
export function perfectMatching(p: Puzzle, isTent: (i: number) => boolean): boolean {
  const tents: number[] = [];
  const trees: number[] = [];
  for (let i = 0; i < p.tree.length; i++) {
    if (p.tree[i]) trees.push(i);
    else if (isTent(i)) tents.push(i);
  }
  if (tents.length !== trees.length) return false;
  const owner = new Map<number, number>(); // tree -> tent
  const tryTent = (t: number, seen: Set<number>): boolean => {
    for (const tr of orth(p, t)) {
      if (!p.tree[tr] || seen.has(tr)) continue;
      seen.add(tr);
      const cur = owner.get(tr);
      if (cur === undefined || tryTent(cur, seen)) {
        owner.set(tr, t);
        return true;
      }
    }
    return false;
  };
  return tents.every((t) => tryTent(t, new Set()));
}

// ---------------------------------------------------------------- player state

export interface PlayState {
  marks: Mark[];
}

export const start = (p: Puzzle): PlayState => ({ marks: Array<Mark>(p.tree.length).fill(EMPTY) });

/** Tap order: 'grass-first' is empty → X → tent → empty; 'tent-first' is empty → tent → X → empty. */
export type TapOrder = 'grass-first' | 'tent-first';

export function cycled(m: Mark, order: TapOrder): Mark {
  if (order === 'grass-first') return m === EMPTY ? GRASS : m === GRASS ? TENT : EMPTY;
  return m === EMPTY ? TENT : m === TENT ? GRASS : EMPTY;
}

export function setMarks(p: Puzzle, s: PlayState, cells: readonly number[], m: Mark): PlayState {
  const marks = s.marks.slice();
  let changed = false;
  for (const i of cells) {
    if (p.tree[i] || marks[i] === m) continue;
    marks[i] = m;
    changed = true;
  }
  return changed ? { marks } : s;
}

/** Solved when the tents follow every rule (the answer is unique, so that is the answer). */
export function solved(p: Puzzle, s: PlayState): boolean {
  const isTent = (i: number) => s.marks[i] === TENT && !p.tree[i];
  for (let r = 0; r < p.rows; r++) if (rowCells(p, r).filter(isTent).length !== p.rowClues[r]) return false;
  for (let c = 0; c < p.cols; c++) if (colCells(p, c).filter(isTent).length !== p.colClues[c]) return false;
  for (let i = 0; i < s.marks.length; i++) if (isTent(i) && around(p, i).some(isTent)) return false;
  return perfectMatching(p, isTent);
}

export type LineState = 'open' | 'full' | 'done' | 'over';

/**
 * Instant feedback for the clue numbers: full (all tents there, empty cells left: tap the number
 * to ✕ them), done (all tents there and nothing left empty), over (too many, or no room left).
 */
export function lineState(p: Puzzle, s: PlayState, cells: number[], clue: number): LineState {
  let tents = 0;
  let empty = 0;
  for (const i of cells) {
    if (p.tree[i]) continue;
    if (s.marks[i] === TENT) tents++;
    else if (s.marks[i] === EMPTY) empty++;
  }
  if (tents > clue || tents + empty < clue) return 'over';
  return tents === clue ? (empty ? 'full' : 'done') : 'open';
}

/** Tents that break a rule right now: touching another tent, or with no tree beside them. */
export function badTents(p: Puzzle, s: PlayState): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < s.marks.length; i++) {
    if (s.marks[i] !== TENT) continue;
    if (around(p, i).some((j) => s.marks[j] === TENT)) bad.add(i);
    if (!orth(p, i).some((j) => p.tree[j])) bad.add(i);
  }
  return bad;
}

/** Trees with a tent next to them (happy), and trees that can no longer get one (sad). */
export function treeMoods(p: Puzzle, s: PlayState): { happy: Set<number>; sad: Set<number> } {
  const happy = new Set<number>();
  const sad = new Set<number>();
  for (let i = 0; i < p.tree.length; i++) {
    if (!p.tree[i]) continue;
    const n = orth(p, i).filter((j) => !p.tree[j]);
    if (n.some((j) => s.marks[j] === TENT)) happy.add(i);
    else if (n.every((j) => s.marks[j] === GRASS)) sad.add(i);
  }
  return { happy, sad };
}

/** Stars come from hints: none = 3, one = 2, more = 1. */
export function starsFor(hintsUsed: number): LabStars {
  return hintsUsed === 0 ? 3 : hintsUsed === 1 ? 2 : 1;
}

// ---------------------------------------------------------------- logic solver

/** -1 unknown, 0 grass (or tree), 1 tent. */
export type Know = Int8Array;

export type Rule =
  | 'full' // the line already has all its tents: the rest is grass
  | 'touch' // next to a tent: grass
  | 'far' // no tree beside it: grass
  | 'lonely' // the tree has only this one spot left: tent
  | 'fill' // the line needs every empty spot: tents
  | 'paired' // every tree beside it already has its own tent: grass / the tree's only free spot
  | 'line'; // counting the line's possible spots (tents may not touch)

export const RULE_LEVEL: Record<Rule, 1 | 2> = { full: 1, touch: 1, far: 1, lonely: 1, fill: 1, paired: 2, line: 2 };

export interface Step {
  i: number;
  tent: boolean;
  rule: Rule;
  /** The row or column the step came from (for highlighting), if any. */
  line?: { kind: 'row' | 'col'; index: number };
}

export function knowFrom(p: Puzzle, s?: PlayState): Know {
  const k = new Int8Array(p.tree.length).fill(-1);
  for (let i = 0; i < k.length; i++) {
    if (p.tree[i]) k[i] = 0;
    else if (s) k[i] = s.marks[i] === TENT ? 1 : s.marks[i] === GRASS ? 0 : -1;
  }
  return k;
}

const CONTRA = 'contradiction' as const;

/** Lines as (cells, clue, label) triples. */
function lines(p: Puzzle) {
  const out: { cells: number[]; clue: number; kind: 'row' | 'col'; index: number }[] = [];
  for (let r = 0; r < p.rows; r++) out.push({ cells: rowCells(p, r), clue: p.rowClues[r], kind: 'row', index: r });
  for (let c = 0; c < p.cols; c++) out.push({ cells: colCells(p, c), clue: p.colClues[c], kind: 'col', index: c });
  return out;
}

/** Any rule already broken? */
export function contradiction(p: Puzzle, k: Know): boolean {
  for (const { cells, clue } of lines(p)) {
    let t = 0;
    let u = 0;
    for (const i of cells) {
      if (k[i] === 1) t++;
      else if (k[i] === -1) u++;
    }
    if (t > clue || t + u < clue) return true;
  }
  for (let i = 0; i < k.length; i++) {
    if (p.tree[i]) {
      if (!orth(p, i).some((j) => !p.tree[j] && k[j] !== 0)) return true;
    } else if (k[i] === 1) {
      if (around(p, i).some((j) => k[j] === 1 && !p.tree[j])) return true;
      if (!orth(p, i).some((j) => p.tree[j])) return true;
    }
  }
  if (!k.includes(-1)) return !perfectMatching(p, (i) => k[i] === 1);
  return false;
}

/** Trees whose tent is forced, and the tents they own (sound in every solution). */
function forcedPairs(p: Puzzle, k: Know) {
  const treeOf = new Map<number, number>(); // tent -> tree
  const paired = new Set<number>();
  let changed = true;
  while (changed) {
    changed = false;
    for (let t = 0; t < k.length; t++) {
      if (!p.tree[t] || paired.has(t)) continue;
      const cand = orth(p, t).filter((j) => !p.tree[j] && k[j] !== 0 && !treeOf.has(j));
      if (cand.length === 1 && k[cand[0]] === 1) {
        paired.add(t);
        treeOf.set(cand[0], t);
        changed = true;
      }
    }
    for (let i = 0; i < k.length; i++) {
      if (k[i] !== 1 || p.tree[i] || treeOf.has(i)) continue;
      const trees = orth(p, i).filter((j) => p.tree[j] && !paired.has(j));
      if (trees.length === 1) {
        paired.add(trees[0]);
        treeOf.set(i, trees[0]);
        changed = true;
      }
    }
  }
  return { paired, treeOf };
}

/** The simplest next deduction (or a contradiction, or null when stuck / done). */
export function nextStep(p: Puzzle, k: Know, maxLevel: 1 | 2 = 2): Step | typeof CONTRA | null {
  if (contradiction(p, k)) return CONTRA;
  const L = lines(p);
  // full: the line already has its tents.
  for (const { cells, clue, kind, index } of L) {
    const t = cells.filter((i) => k[i] === 1).length;
    const u = cells.find((i) => k[i] === -1);
    if (t === clue && u !== undefined) return { i: u, tent: false, rule: 'full', line: { kind, index } };
  }
  // touch: next to a tent.
  for (let i = 0; i < k.length; i++) if (k[i] === -1 && around(p, i).some((j) => k[j] === 1)) return { i, tent: false, rule: 'touch' };
  // far: no tree beside it.
  for (let i = 0; i < k.length; i++) if (k[i] === -1 && !orth(p, i).some((j) => p.tree[j])) return { i, tent: false, rule: 'far' };
  // lonely: a tree with no tent yet and only one possible spot.
  for (let t = 0; t < k.length; t++) {
    if (!p.tree[t]) continue;
    const n = orth(p, t).filter((j) => !p.tree[j] && k[j] !== 0);
    if (n.length === 1 && k[n[0]] === -1) return { i: n[0], tent: true, rule: 'lonely' };
  }
  // fill: the line needs every empty spot.
  for (const { cells, clue, kind, index } of L) {
    const t = cells.filter((i) => k[i] === 1).length;
    const u = cells.filter((i) => k[i] === -1);
    if (u.length && t + u.length === clue) return { i: u[0], tent: true, rule: 'fill', line: { kind, index } };
  }
  if (maxLevel < 2) return null;
  // paired: forced tree-tent pairs.
  const { paired, treeOf } = forcedPairs(p, k);
  for (let i = 0; i < k.length; i++) {
    if (k[i] !== -1) continue;
    const trees = orth(p, i).filter((j) => p.tree[j]);
    if (trees.length && trees.every((t) => paired.has(t))) return { i, tent: false, rule: 'paired' };
  }
  for (let t = 0; t < k.length; t++) {
    if (!p.tree[t] || paired.has(t)) continue;
    const cand = orth(p, t).filter((j) => !p.tree[j] && k[j] !== 0 && !treeOf.has(j));
    if (cand.length === 0) return CONTRA;
    if (cand.length === 1 && k[cand[0]] === -1) return { i: cand[0], tent: true, rule: 'paired' };
  }
  // line: try every way to put the missing tents in the line's empty spots.
  for (const { cells, clue, kind, index } of L) {
    const u = cells.filter((i) => k[i] === -1);
    if (!u.length) continue;
    const need = clue - cells.filter((i) => k[i] === 1).length;
    const hits = new Array(u.length).fill(0);
    let ways = 0;
    const pick = (from: number, chosen: number[]) => {
      if (chosen.length === need) {
        ways++;
        for (const x of chosen) hits[x]++;
        return;
      }
      for (let x = from; x < u.length; x++) {
        if (chosen.length && around(p, u[x]).includes(u[chosen[chosen.length - 1]])) continue;
        chosen.push(x);
        pick(x + 1, chosen);
        chosen.pop();
      }
    };
    pick(0, []);
    if (!ways) return CONTRA;
    for (let x = 0; x < u.length; x++) {
      if (hits[x] === ways) return { i: u[x], tent: true, rule: 'line', line: { kind, index } };
      if (hits[x] === 0) return { i: u[x], tent: false, rule: 'line', line: { kind, index } };
    }
  }
  return null;
}

export interface LogicResult {
  solved: boolean;
  steps: Step[];
  counts: Record<Rule, number>;
  level: 0 | 1 | 2;
}

/** Solves by deduction only (no guessing). `solved` is false if it gets stuck. */
export function logicSolve(p: Puzzle, maxLevel: 1 | 2 = 2, from?: Know): LogicResult {
  const k = from ? new Int8Array(from) : knowFrom(p);
  const steps: Step[] = [];
  const counts: Record<Rule, number> = { full: 0, touch: 0, far: 0, lonely: 0, fill: 0, paired: 0, line: 0 };
  let level: 0 | 1 | 2 = 0;
  for (;;) {
    const st = nextStep(p, k, maxLevel);
    if (st === CONTRA || st === null) break;
    k[st.i] = st.tent ? 1 : 0;
    steps.push(st);
    counts[st.rule]++;
    level = Math.max(level, RULE_LEVEL[st.rule]) as 0 | 1 | 2;
  }
  const solved = !k.includes(-1) && !contradiction(p, k);
  return { solved, steps, counts, level };
}

/** Counts solutions (up to `limit`) by deduction + branching. */
export function countSolutions(p: Puzzle, limit = 2): number {
  let found = 0;
  const go = (k: Know) => {
    if (found >= limit) return;
    for (;;) {
      const st = nextStep(p, k, 1);
      if (st === CONTRA) return;
      if (st === null) break;
      k[st.i] = st.tent ? 1 : 0;
    }
    const u = k.indexOf(-1);
    if (u < 0) {
      if (!contradiction(p, k)) found++;
      return;
    }
    for (const v of [1, 0]) {
      const next = new Int8Array(k);
      next[u] = v;
      go(next);
    }
  };
  go(knowFrom(p));
  return found;
}

// ---------------------------------------------------------------- hints

export type Hint =
  | { kind: 'wrong'; i: number }
  | { kind: 'step'; step: Step }
  | { kind: 'reveal'; i: number; tent: boolean };

/** One next step for the player: first a wrong mark, else the simplest deduction. */
export function hint(p: Puzzle, s: PlayState): Hint | null {
  for (let i = 0; i < s.marks.length; i++) {
    if (p.tree[i]) continue;
    if ((s.marks[i] === TENT && !p.answer[i]) || (s.marks[i] === GRASS && p.answer[i])) return { kind: 'wrong', i };
  }
  const st = nextStep(p, knowFrom(p, s), 2);
  if (st && st !== CONTRA) return { kind: 'step', step: st };
  for (let i = 0; i < s.marks.length; i++) {
    if (!p.tree[i] && s.marks[i] === EMPTY) return { kind: 'reveal', i, tent: p.answer[i] };
  }
  return null;
}

// ---------------------------------------------------------------- generator

/** Small seeded PRNG (mulberry32) so generated stages are reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random board with `trees` tree-tent pairs (no checks on uniqueness). */
export function randomBoard(rows: number, cols: number, trees: number, rand: () => number): Puzzle | null {
  const dims = { rows, cols };
  const n = rows * cols;
  const tree = Array<boolean>(n).fill(false);
  const answer = Array<boolean>(n).fill(false);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let placed = 0;
  for (const i of order) {
    if (placed === trees) break;
    if (tree[i] || answer[i] || around(dims, i).some((j) => answer[j])) continue;
    const spots = orth(dims, i).filter((j) => !tree[j] && !answer[j]);
    if (!spots.length) continue;
    answer[i] = true;
    tree[spots[Math.floor(rand() * spots.length)]] = true;
    placed++;
  }
  if (placed < trees) return null;
  return parse(format({ rows, cols, tree, answer }));
}
