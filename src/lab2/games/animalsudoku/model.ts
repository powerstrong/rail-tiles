import type { LabStars } from '../../types';

/**
 * 동물 친구 스도쿠: pure rules, a kid-level logic solver (singles only) and a brute-force
 * counter for uniqueness. React-free so vitest can check every stage.
 *
 * A board is `n × n` (4 or 6) split into boxes of `br` rows × `bc` columns (2×2 or 2×3).
 * Cells hold an animal index `0..n-1`, or -1 when empty.
 */
export interface Shape {
  n: number;
  br: number;
  bc: number;
}

export const shapeOf = (n: number): Shape => (n === 4 ? { n, br: 2, bc: 2 } : { n, br: 2, bc: 3 });

/** Parse a stage string: one char per cell, '.' empty, '1'..'6' an animal (1-based). */
export function parseGrid(text: string): number[] {
  return [...text.replace(/\s+/g, '')].map((c) => (c === '.' ? -1 : Number(c) - 1));
}

export const formatGrid = (g: readonly number[]) => g.map((v) => (v < 0 ? '.' : String(v + 1))).join('');

export const rowOf = (s: Shape, i: number) => Math.floor(i / s.n);
export const colOf = (s: Shape, i: number) => i % s.n;
export const boxOf = (s: Shape, i: number) => Math.floor(rowOf(s, i) / s.br) * (s.n / s.bc) + Math.floor(colOf(s, i) / s.bc);

export type UnitKind = 'row' | 'col' | 'box';
export interface Unit {
  kind: UnitKind;
  index: number;
  cells: number[];
}

const unitCache = new Map<number, Unit[]>();
/** All rows, columns and boxes, each as a list of cell indices. */
export function units(s: Shape): Unit[] {
  const hit = unitCache.get(s.n);
  if (hit) return hit;
  const out: Unit[] = [];
  for (let r = 0; r < s.n; r++) out.push({ kind: 'row', index: r, cells: Array.from({ length: s.n }, (_, c) => r * s.n + c) });
  for (let c = 0; c < s.n; c++) out.push({ kind: 'col', index: c, cells: Array.from({ length: s.n }, (_, r) => r * s.n + c) });
  for (let b = 0; b < s.n; b++) out.push({ kind: 'box', index: b, cells: [] });
  for (let i = 0; i < s.n * s.n; i++) out[2 * s.n + boxOf(s, i)].cells.push(i);
  unitCache.set(s.n, out);
  return out;
}

/** Cells that share a row, column or box with `i` (not `i` itself). */
export function peers(s: Shape, i: number): number[] {
  const set = new Set<number>();
  for (const u of units(s)) if (u.cells.includes(i)) for (const j of u.cells) if (j !== i) set.add(j);
  return [...set];
}

/** Animals that can still go in empty cell `i` (none clash with a peer). */
export function candidates(s: Shape, g: readonly number[], i: number): number[] {
  if (g[i] >= 0) return [];
  const used = new Set(peers(s, i).map((j) => g[j]));
  return Array.from({ length: s.n }, (_, a) => a).filter((a) => !used.has(a));
}

/** Cells whose animal appears twice in one of its row / column / box. */
export function conflicts(s: Shape, g: readonly number[]): Set<number> {
  const bad = new Set<number>();
  for (const u of units(s)) {
    const seen = new Map<number, number[]>();
    for (const i of u.cells) if (g[i] >= 0) seen.set(g[i], [...(seen.get(g[i]) ?? []), i]);
    for (const list of seen.values()) if (list.length > 1) list.forEach((i) => bad.add(i));
  }
  return bad;
}

export const isFull = (g: readonly number[]) => g.every((v) => v >= 0);
export const isSolved = (s: Shape, g: readonly number[]) => isFull(g) && conflicts(s, g).size === 0;

/** Count solutions by backtracking, stopping at `limit`. */
export function countSolutions(s: Shape, start: readonly number[], limit = 2): number {
  const g = start.slice();
  let count = 0;
  const go = (): void => {
    if (count >= limit) return;
    let best = -1;
    let bestC: number[] = [];
    for (let i = 0; i < g.length; i++) {
      if (g[i] >= 0) continue;
      const c = candidates(s, g, i);
      if (c.length === 0) return;
      if (best < 0 || c.length < bestC.length) {
        best = i;
        bestC = c;
      }
    }
    if (best < 0) {
      if (conflicts(s, g).size === 0) count++;
      return;
    }
    for (const a of bestC) {
      g[best] = a;
      go();
      g[best] = -1;
    }
  };
  if (conflicts(s, g).size === 0) go();
  return count;
}

/** The unique solution (or null). */
export function solve(s: Shape, start: readonly number[]): number[] | null {
  const g = start.slice();
  const go = (): boolean => {
    const i = g.findIndex((v) => v < 0);
    if (i < 0) return true;
    for (const a of candidates(s, g, i)) {
      g[i] = a;
      if (go()) return true;
    }
    g[i] = -1;
    return false;
  };
  return go() ? g : null;
}

/**
 * One logical step a child can see:
 *  - 'last': the cell is the only empty one in a row / column / box (easiest);
 *  - 'hidden': in a row / column / box the animal fits only this cell;
 *  - 'naked': only one animal is left for this cell after looking at all three.
 */
export interface Step {
  cell: number;
  animal: number;
  kind: 'last' | 'hidden' | 'naked';
  unit?: Unit;
}

export function nextStep(s: Shape, g: readonly number[]): Step | null {
  const us = units(s);
  // 1. the last empty cell of a unit, preferring boxes then rows then columns
  for (const kind of ['row', 'col', 'box'] as const) {
    for (const u of us) {
      if (u.kind !== kind) continue;
      const empty = u.cells.filter((i) => g[i] < 0);
      if (empty.length !== 1) continue;
      const c = candidates(s, g, empty[0]);
      if (c.length === 1) return { cell: empty[0], animal: c[0], kind: 'last', unit: u };
    }
  }
  // 2. hidden single: an animal that fits only one cell of a unit
  for (const u of us) {
    for (let a = 0; a < s.n; a++) {
      if (u.cells.some((i) => g[i] === a)) continue;
      const spots = u.cells.filter((i) => g[i] < 0 && candidates(s, g, i).includes(a));
      if (spots.length === 1) return { cell: spots[0], animal: a, kind: 'hidden', unit: u };
    }
  }
  // 3. naked single
  for (let i = 0; i < g.length; i++) {
    if (g[i] >= 0) continue;
    const c = candidates(s, g, i);
    if (c.length === 1) return { cell: i, animal: c[0], kind: 'naked' };
  }
  return null;
}

/** Solve with singles only. Returns the steps, or null when it gets stuck (would need guessing). */
export function logicSolve(s: Shape, start: readonly number[]): { steps: Step[]; grid: number[] } | null {
  const g = start.slice();
  const steps: Step[] = [];
  while (!isFull(g)) {
    const st = nextStep(s, g);
    if (!st) return null;
    g[st.cell] = st.animal;
    steps.push(st);
  }
  return conflicts(s, g).size === 0 ? { steps, grid: g } : null;
}

/** How hard a puzzle feels: each step costs 1 ('last' cell), 2 (hidden single) or 3 (naked single). */
export function difficulty(s: Shape, start: readonly number[]): number {
  const r = logicSolve(s, start);
  if (!r) return Infinity;
  return r.steps.reduce((sum, st) => sum + (st.kind === 'last' ? 1 : st.kind === 'hidden' ? 2 : 3), 0);
}

// ---------------------------------------------------------------- play state

export interface PlayState {
  shape: Shape;
  givens: boolean[];
  grid: number[];
  /** Pencil marks: bit `a` set = small dot for animal `a`. */
  marks: number[];
  /** Placements that did not match the answer (kept even after undo, like real mistakes). */
  mistakes: number;
  hints: number;
}

export function startPlay(n: number, puzzle: string): PlayState {
  const grid = parseGrid(puzzle);
  return { shape: shapeOf(n), givens: grid.map((v) => v >= 0), grid, marks: grid.map(() => 0), mistakes: 0, hints: 0 };
}

/** Put `animal` in cell `i` (same animal again empties it). Pencil marks of that animal leave the peers. */
export function place(p: PlayState, i: number, animal: number, answer: readonly number[]): PlayState {
  if (p.givens[i]) return p;
  const grid = p.grid.slice();
  const marks = p.marks.slice();
  if (grid[i] === animal) {
    grid[i] = -1;
    return { ...p, grid };
  }
  grid[i] = animal;
  marks[i] = 0;
  for (const j of peers(p.shape, i)) marks[j] &= ~(1 << animal);
  return { ...p, grid, marks, mistakes: p.mistakes + (answer[i] === animal ? 0 : 1) };
}

/** Toggle a small pencil dot for `animal` in empty cell `i`. */
export function toggleMark(p: PlayState, i: number, animal: number): PlayState {
  if (p.givens[i] || p.grid[i] >= 0) return p;
  const marks = p.marks.slice();
  marks[i] ^= 1 << animal;
  return { ...p, marks };
}

/** What the hint shows: a wrong animal to look at again, or the next logical step. */
export type Hint = { type: 'wrong'; cell: number } | { type: 'step'; step: Step };

export function hintFor(p: PlayState, answer: readonly number[]): Hint | null {
  const wrong = p.grid.findIndex((v, i) => v >= 0 && !p.givens[i] && v !== answer[i]);
  if (wrong >= 0) return { type: 'wrong', cell: wrong };
  const st = nextStep(p.shape, p.grid);
  return st ? { type: 'step', step: st } : null;
}

/** ★★★ with no hint and at most one slip, ★★ within three, ★ otherwise. */
export function starsFor(p: Pick<PlayState, 'mistakes' | 'hints'>): LabStars {
  const cost = p.mistakes + p.hints;
  return cost <= 1 ? 3 : cost <= 3 ? 2 : 1;
}

// ---------------------------------------------------------------- generator (used by the script)

/** Small seeded RNG so generated stages are repeatable. */
export function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

export function shuffle<T>(a: T[], r: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A random full grid. */
export function randomFull(s: Shape, r: () => number): number[] {
  const g = Array(s.n * s.n).fill(-1);
  const go = (i: number): boolean => {
    if (i === g.length) return true;
    for (const a of shuffle(Array.from({ length: s.n }, (_, k) => k), r)) {
      if (candidates(s, g, i).includes(a)) {
        g[i] = a;
        if (go(i + 1)) return true;
        g[i] = -1;
      }
    }
    return false;
  };
  go(0);
  return g;
}

/**
 * Remove cells from a full grid one by one (random order) while the puzzle stays unique and
 * logic-solvable, until `blanks` cells are empty. Returns null if it could not get there.
 */
export function carve(s: Shape, full: readonly number[], blanks: number, r: () => number): number[] | null {
  const g = full.slice();
  let empty = 0;
  for (const i of shuffle(Array.from({ length: g.length }, (_, k) => k), r)) {
    if (empty >= blanks) break;
    const keep = g[i];
    g[i] = -1;
    if (countSolutions(s, g) === 1 && logicSolve(s, g)) empty++;
    else g[i] = keep;
  }
  return empty === blanks ? g : null;
}
