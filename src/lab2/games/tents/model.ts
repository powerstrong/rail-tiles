import type { LabStars } from '../../types';

/**
 * 숲속 캠핑 (tents): pure rules, a step-by-step logic solver (for hints and for checking that
 * every stage needs no guessing), a full solution counter (uniqueness) and a generator.
 * React-free so vitest and the generation script can use it.
 *
 * Rules: every tree gets exactly one tent right next to it (up/down/left/right), tents never
 * touch each other (not even diagonally), and the number beside each row/column says how
 * many tents are in that line.
 *
 * Board letters: 'T' tree, 'A' tent in the answer, '.' grass, 'W' stream water and 'M' mushroom
 * (no tent there), 'G' a friend's tent that is already pitched (part of the answer, fixed).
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
  water: boolean[];
  rock: boolean[];
  /** Tents already pitched at the start (part of the answer, cannot be changed). */
  given: boolean[];
  /** The (unique) answer: where the tents are (given tents included). */
  answer: boolean[];
  rowClues: number[];
  colClues: number[];
  /** Cells the player cannot change: trees, water, mushrooms, given tents (and with `assist`, cells with no tree beside them). */
  fixed: boolean[];
  /** Helper mode: cells with no tree nearby start as grass, and ✕ appears around every tent by itself. */
  assist: boolean;
}

/** Parses rows of 'T', 'A', '.', 'W', 'M', 'G' (see above). */
export function parse(lines: readonly string[], assist = false): Puzzle {
  const rows = lines.length;
  const cols = lines[0].length;
  const tree: boolean[] = [];
  const water: boolean[] = [];
  const rock: boolean[] = [];
  const given: boolean[] = [];
  const answer: boolean[] = [];
  for (const line of lines) {
    if (line.length !== cols) throw new Error(`ragged puzzle row: ${line}`);
    for (const ch of line) {
      if (!'TA.WMG'.includes(ch)) throw new Error(`unknown cell '${ch}' in ${line}`);
      tree.push(ch === 'T');
      water.push(ch === 'W');
      rock.push(ch === 'M');
      given.push(ch === 'G');
      answer.push(ch === 'A' || ch === 'G');
    }
  }
  const rowClues = Array.from({ length: rows }, (_, r) => answer.slice(r * cols, r * cols + cols).filter(Boolean).length);
  const colClues = Array.from({ length: cols }, (_, c) => Array.from({ length: rows }, (_, r) => answer[r * cols + c]).filter(Boolean).length);
  const p: Puzzle = { rows, cols, tree, water, rock, given, answer, rowClues, colClues, fixed: [], assist };
  p.fixed = tree.map((t, i) => t || water[i] || rock[i] || given[i] || (assist && far(p, i)));
  return p;
}

export function format(p: Pick<Puzzle, 'rows' | 'cols' | 'tree' | 'answer'> & Partial<Pick<Puzzle, 'water' | 'rock' | 'given'>>): string[] {
  return Array.from({ length: p.rows }, (_, r) =>
    Array.from({ length: p.cols }, (_, c) => {
      const i = r * p.cols + c;
      if (p.tree[i]) return 'T';
      if (p.water?.[i]) return 'W';
      if (p.rock?.[i]) return 'M';
      if (p.given?.[i]) return 'G';
      return p.answer[i] ? 'A' : '.';
    }).join(''),
  );
}

/** Water or mushroom: never a tent. */
export const blocked = (p: Puzzle, i: number) => p.water[i] || p.rock[i];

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

/** A free cell with no tree beside it: can never hold a tent. */
export function far(p: Pick<Puzzle, 'rows' | 'cols' | 'tree' | 'water' | 'rock' | 'given'>, i: number): boolean {
  if (p.tree[i] || p.water[i] || p.rock[i] || p.given[i]) return false;
  return !orth(p, i).some((j) => p.tree[j]);
}

export const rowCells = (p: Puzzle, r: number) => Array.from({ length: p.cols }, (_, c) => r * p.cols + c);
export const colCells = (p: Puzzle, c: number) => Array.from({ length: p.rows }, (_, r) => r * p.cols + c);

/** A maximum matching of tents to neighbouring trees: tent -> tree. */
export function matchTents(p: Puzzle, isTent: (i: number) => boolean): Map<number, number> {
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
  const treesBeside = (i: number) => orth(p, i).filter((j) => p.tree[j]).length;
  // Tents with a single tree first, so the obvious pairs win.
  const tents = p.tree.map((_, i) => i).filter((i) => !p.tree[i] && isTent(i));
  tents.sort((a, b) => treesBeside(a) - treesBeside(b) || a - b);
  for (const t of tents) tryTent(t, new Set());
  const out = new Map<number, number>();
  for (const [tree, tent] of owner) out.set(tent, tree);
  return out;
}

/** Is there a way to give every tree its own neighbouring tent (and every tent a tree)? */
export function perfectMatching(p: Puzzle, isTent: (i: number) => boolean): boolean {
  let tents = 0;
  let trees = 0;
  for (let i = 0; i < p.tree.length; i++) {
    if (p.tree[i]) trees++;
    else if (isTent(i)) tents++;
  }
  if (tents !== trees) return false;
  return matchTents(p, isTent).size === trees;
}

// ---------------------------------------------------------------- player state

export interface PlayState {
  marks: Mark[];
  /** ✕ marks the helper put around a tent (they go away when no tent needs them). */
  auto: boolean[];
}

/** Puts the helper's ✕ around every tent, and takes away helper ✕ that no tent needs any more. */
function withAuto(p: Puzzle, marks: Mark[], auto: boolean[]): PlayState {
  if (!p.assist) return { marks, auto };
  const isTent = (j: number) => marks[j] === TENT && !p.tree[j];
  for (let i = 0; i < marks.length; i++) {
    if (auto[i] && marks[i] === GRASS && !around(p, i).some(isTent)) {
      marks[i] = EMPTY;
      auto[i] = false;
    }
  }
  for (let i = 0; i < marks.length; i++) {
    if (!isTent(i)) continue;
    for (const j of around(p, i)) {
      if (!p.fixed[j] && marks[j] === EMPTY) {
        marks[j] = GRASS;
        auto[j] = true;
      }
    }
  }
  return { marks, auto };
}

export function start(p: Puzzle): PlayState {
  const marks = p.tree.map((t, i): Mark => (p.given[i] ? TENT : !t && p.fixed[i] ? GRASS : EMPTY));
  return withAuto(p, marks, Array<boolean>(marks.length).fill(false));
}

/** The two tools: '⛺' puts a tent (or takes it away), '✕' puts a grass mark (or takes it away). */
export type Tool = 'tent' | 'grass';

/** What one tap does with the selected tool. */
export function tapped(m: Mark, tool: Tool): Mark {
  if (tool === 'tent') return m === TENT ? EMPTY : TENT;
  return m === GRASS ? EMPTY : GRASS;
}

/** Sets cells to a mark (fixed cells are skipped). Returns the same state if nothing changed. */
export function setMarks(p: Puzzle, s: PlayState, cells: readonly number[], m: Mark): PlayState {
  const marks = s.marks.slice();
  const auto = s.auto.slice();
  let changed = false;
  for (const i of cells) {
    if (p.fixed[i] || marks[i] === m) continue;
    marks[i] = m;
    auto[i] = false;
    changed = true;
  }
  return changed ? withAuto(p, marks, auto) : s;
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

/** Why a tent is red: touching another tent, or no tree beside it. */
export type BadWhy = 'touch' | 'tree';

/** Tents that break a rule right now, with the reason. */
export function badTents(p: Puzzle, s: PlayState): Map<number, BadWhy> {
  const bad = new Map<number, BadWhy>();
  for (let i = 0; i < s.marks.length; i++) {
    if (s.marks[i] !== TENT || p.tree[i]) continue;
    if (!orth(p, i).some((j) => p.tree[j])) bad.set(i, 'tree');
    else if (around(p, i).some((j) => s.marks[j] === TENT && !p.tree[j])) bad.set(i, 'touch');
  }
  return bad;
}

/**
 * Honest tree faces: a tree smiles only when it has its own tent (a matching that gives each
 * tree at most one rule-following tent), and is sad when it can no longer get one.
 * `pairs` maps each happy tent to its tree (for the little rope between them).
 */
export function treeMoods(p: Puzzle, s: PlayState): { happy: Set<number>; sad: Set<number>; pairs: Map<number, number> } {
  const bad = badTents(p, s);
  const pairs = matchTents(p, (i) => s.marks[i] === TENT && !bad.has(i));
  const happy = new Set(pairs.values());
  const sad = new Set<number>();
  for (let i = 0; i < p.tree.length; i++) {
    if (!p.tree[i] || happy.has(i)) continue;
    const n = orth(p, i).filter((j) => !p.tree[j]);
    if (n.every((j) => s.marks[j] === GRASS || blocked(p, j))) sad.add(i);
  }
  return { happy, sad, pairs };
}

/** Stars come from hints (pointing at a mistake is free): 0-1 = 3, 2-3 = 2, more = 1. */
export function starsFor(hintsUsed: number): LabStars {
  return hintsUsed <= 1 ? 3 : hintsUsed <= 3 ? 2 : 1;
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
  /** For 'line': how many tents the line still needs and the cells they could go in. */
  need?: number;
  cands?: number[];
  /** For 'lonely' / 'paired' tents: the tree the tent belongs to. */
  tree?: number;
}

export function knowFrom(p: Puzzle, s?: PlayState): Know {
  const k = new Int8Array(p.tree.length).fill(-1);
  for (let i = 0; i < k.length; i++) {
    if (p.tree[i] || blocked(p, i)) k[i] = 0;
    else if (p.given[i]) k[i] = 1;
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
  // lonely: a tree with only one possible spot.
  for (let t = 0; t < k.length; t++) {
    if (!p.tree[t]) continue;
    const n = orth(p, t).filter((j) => !p.tree[j] && k[j] !== 0);
    if (n.length === 1 && k[n[0]] === -1) return { i: n[0], tent: true, rule: 'lonely', tree: t };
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
    if (cand.length === 1 && k[cand[0]] === -1) return { i: cand[0], tent: true, rule: 'paired', tree: t };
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
      const base = { rule: 'line' as const, line: { kind, index }, need, cands: u };
      if (hits[x] === ways) return { i: u[x], tent: true, ...base };
      if (hits[x] === 0) return { i: u[x], tent: false, ...base };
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

/** Why a mark is wrong: touching tents, no tree, too many in a line, wrong spot, or a ✕ on a tent spot. */
export type WrongWhy = BadWhy | 'line' | 'spot' | 'grass';

export type Hint =
  | { kind: 'wrong'; i: number; why: WrongWhy }
  | { kind: 'step'; step: Step }
  | { kind: 'reveal'; i: number; tent: boolean };

/**
 * One next step for the player: first a wrong mark (tents before ✕, the most recently touched
 * first when `recent` lists cells newest first), else the simplest deduction.
 */
export function hint(p: Puzzle, s: PlayState, recent: readonly number[] = []): Hint | null {
  const wrong: number[] = [];
  for (let i = 0; i < s.marks.length; i++) {
    if (p.fixed[i]) continue;
    if ((s.marks[i] === TENT && !p.answer[i]) || (s.marks[i] === GRASS && p.answer[i] && !s.auto[i])) wrong.push(i);
  }
  if (wrong.length) {
    const rank = (i: number) => {
      const r = recent.indexOf(i);
      return (r < 0 ? 1e6 : r) + (s.marks[i] === TENT ? 0 : 1e7);
    };
    wrong.sort((a, b) => rank(a) - rank(b) || a - b);
    const i = wrong[0];
    if (s.marks[i] === GRASS) return { kind: 'wrong', i, why: 'grass' };
    const bad = badTents(p, s).get(i);
    if (bad) return { kind: 'wrong', i, why: bad };
    const r = Math.floor(i / p.cols);
    const c = i % p.cols;
    const over = lineState(p, s, rowCells(p, r), p.rowClues[r]) === 'over' || lineState(p, s, colCells(p, c), p.colClues[c]) === 'over';
    return { kind: 'wrong', i, why: over ? 'line' : 'spot' };
  }
  // A wrong helper ✕ can only come from a wrong tent, which is handled above.
  const st = nextStep(p, knowFrom(p, s), 2);
  if (st && st !== CONTRA) return { kind: 'step', step: st };
  for (let i = 0; i < s.marks.length; i++) {
    if (!p.fixed[i] && s.marks[i] === EMPTY) return { kind: 'reveal', i, tent: p.answer[i] };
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

/** A winding stream from the top edge to the bottom edge (cells that become water). */
export function stream(rows: number, cols: number, rand: () => number): boolean[] {
  const water = Array<boolean>(rows * cols).fill(false);
  let c = 1 + Math.floor(rand() * (cols - 2));
  for (let r = 0; r < rows; r++) {
    water[r * cols + c] = true;
    if (r < rows - 1 && rand() < 0.4) {
      const nc = Math.max(0, Math.min(cols - 1, c + (rand() < 0.5 ? -1 : 1)));
      water[r * cols + nc] = true;
      c = nc;
    }
  }
  return water;
}

/**
 * A random board with `trees` tree-tent pairs (no checks on uniqueness). `water` cells stay
 * free of trees and tents; `rocks` mushrooms go on free cells next to a tree (where they matter).
 */
export function randomBoard(rows: number, cols: number, trees: number, rand: () => number, water?: boolean[], rocks = 0): Puzzle | null {
  const dims = { rows, cols };
  const n = rows * cols;
  const tree = Array<boolean>(n).fill(false);
  const answer = Array<boolean>(n).fill(false);
  const wet = water ?? Array<boolean>(n).fill(false);
  const rock = Array<boolean>(n).fill(false);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let placed = 0;
  for (const i of order) {
    if (placed === trees) break;
    if (wet[i] || tree[i] || answer[i] || around(dims, i).some((j) => answer[j])) continue;
    const spots = orth(dims, i).filter((j) => !tree[j] && !answer[j] && !wet[j]);
    if (!spots.length) continue;
    answer[i] = true;
    tree[spots[Math.floor(rand() * spots.length)]] = true;
    placed++;
  }
  if (placed < trees) return null;
  const free = order.filter((i) => !wet[i] && !tree[i] && !answer[i] && orth(dims, i).some((j) => tree[j]));
  for (let k = 0; k < rocks && k < free.length; k++) rock[free[k]] = true;
  return parse(format({ rows, cols, tree, answer, water: wet, rock }));
}
