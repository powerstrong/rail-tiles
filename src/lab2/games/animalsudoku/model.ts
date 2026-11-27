import type { LabStars } from '../../types';

/**
 * 동물 친구 스도쿠: pure rules, a kid-level logic solver (singles only) and a brute-force
 * counter for uniqueness. React-free so vitest can check every stage.
 *
 * A board is `n × n` (4, 5 or 6) split into `n` rooms of `n` cells. Rooms are rectangles
 * (2×2 on 4×4; 2×3 "wide" or 3×2 "tall" on 6×6) or free shapes given as a room map
 * (one letter per cell, 'a'..). A `diag` board also needs each animal once on both diagonals.
 * Cells hold an animal index `0..n-1`, or -1 when empty.
 */
export interface Shape {
  n: number;
  /** Room id of every cell (0..n-1). */
  room: readonly number[];
  /** Both corner-to-corner diagonals are units too. */
  diag: boolean;
  /** Cache key. */
  key: string;
}

export interface ShapeSpec {
  n: number;
  /** 6×6 only: rooms 3 rows tall × 2 columns wide instead of 2×3. */
  tall?: boolean;
  /** Free-shape rooms: one letter per cell, row by row ('a' = room 0). */
  rooms?: string;
  diag?: boolean;
}

export function rectRooms(n: number, br: number, bc: number): number[] {
  return Array.from({ length: n * n }, (_, i) => Math.floor(Math.floor(i / n) / br) * (n / bc) + Math.floor((i % n) / bc));
}

export function makeShape(spec: ShapeSpec): Shape {
  const { n } = spec;
  let room: number[];
  if (spec.rooms) room = [...spec.rooms].map((c) => c.charCodeAt(0) - 97);
  else if (n === 4) room = rectRooms(4, 2, 2);
  else if (n === 6) room = spec.tall ? rectRooms(6, 3, 2) : rectRooms(6, 2, 3);
  else throw new Error(`a ${n}×${n} board needs a room map`);
  const diag = !!spec.diag;
  return { n, room, diag, key: `${n}:${room.join('')}:${diag ? 'x' : ''}` };
}

/** The classic shapes: 4×4 with 2×2 rooms, 6×6 with 2×3 rooms. */
export const shapeOf = (n: number): Shape => makeShape({ n });

/** Rooms are valid: n rooms of n cells, each one connected piece. */
export function roomsValid(s: Shape): boolean {
  const { n, room } = s;
  if (room.length !== n * n) return false;
  for (let r = 0; r < n; r++) {
    const cells = room.flatMap((v, i) => (v === r ? [i] : []));
    if (cells.length !== n) return false;
    const seen = new Set([cells[0]]);
    const todo = [cells[0]];
    while (todo.length) {
      const i = todo.pop()!;
      for (const j of [i - n, i + n, i % n ? i - 1 : -1, (i + 1) % n ? i + 1 : -1]) {
        if (j >= 0 && j < n * n && room[j] === r && !seen.has(j)) {
          seen.add(j);
          todo.push(j);
        }
      }
    }
    if (seen.size !== n) return false;
  }
  return true;
}

/** Parse a stage string: one char per cell, '.' empty, '1'..'6' an animal (1-based). */
export function parseGrid(text: string): number[] {
  return [...text.replace(/\s+/g, '')].map((c) => (c === '.' ? -1 : Number(c) - 1));
}

export const formatGrid = (g: readonly number[]) => g.map((v) => (v < 0 ? '.' : String(v + 1))).join('');

export const rowOf = (s: Shape, i: number) => Math.floor(i / s.n);
export const colOf = (s: Shape, i: number) => i % s.n;
export const boxOf = (s: Shape, i: number) => s.room[i];

export type UnitKind = 'row' | 'col' | 'box' | 'diag';
export interface Unit {
  kind: UnitKind;
  index: number;
  cells: number[];
}

const unitCache = new Map<string, Unit[]>();
/** All rows, columns, rooms (and diagonals), each as a list of cell indices. */
export function units(s: Shape): Unit[] {
  const hit = unitCache.get(s.key);
  if (hit) return hit;
  const out: Unit[] = [];
  for (let r = 0; r < s.n; r++) out.push({ kind: 'row', index: r, cells: Array.from({ length: s.n }, (_, c) => r * s.n + c) });
  for (let c = 0; c < s.n; c++) out.push({ kind: 'col', index: c, cells: Array.from({ length: s.n }, (_, r) => r * s.n + c) });
  for (let b = 0; b < s.n; b++) out.push({ kind: 'box', index: b, cells: [] });
  for (let i = 0; i < s.n * s.n; i++) out[2 * s.n + s.room[i]].cells.push(i);
  if (s.diag) {
    out.push({ kind: 'diag', index: 0, cells: Array.from({ length: s.n }, (_, k) => k * s.n + k) });
    out.push({ kind: 'diag', index: 1, cells: Array.from({ length: s.n }, (_, k) => k * s.n + (s.n - 1 - k)) });
  }
  unitCache.set(s.key, out);
  return out;
}

const peerCache = new Map<string, number[][]>();
/** Cells that share a row, column or box with `i` (not `i` itself). */
export function peers(s: Shape, i: number): number[] {
  let all = peerCache.get(s.key);
  if (!all) {
    all = Array.from({ length: s.n * s.n }, (_, k) => {
      const set = new Set<number>();
      for (const u of units(s)) if (u.cells.includes(k)) for (const j of u.cells) if (j !== k) set.add(j);
      return [...set];
    });
    peerCache.set(s.key, all);
  }
  return all[i];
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
  // 1. the last empty cell of a unit, preferring rooms then rows then columns
  for (const kind of ['box', 'row', 'col', 'diag'] as const) {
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
  /** Pencil marks: bit `a` set = small mark for animal `a`. */
  marks: number[];
  /** Placements that made a clash the child could see (kept even after undo). */
  mistakes: number;
  hints: number;
}

export function startPlay(shape: Shape | number, puzzle: string): PlayState {
  const grid = parseGrid(puzzle);
  const s = typeof shape === 'number' ? shapeOf(shape) : shape;
  return { shape: s, givens: grid.map((v) => v >= 0), grid, marks: grid.map(() => 0), mistakes: 0, hints: 0 };
}

/**
 * Put `animal` in cell `i` (same animal again empties it). Pencil marks of that animal leave the
 * peers. Only a placement that makes a red clash counts as a mistake: the child sees it at once.
 * A quiet wrong animal costs nothing (the hint points at it, and a full board always shows a clash).
 */
export function place(p: PlayState, i: number, animal: number): PlayState {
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
  const clash = peers(p.shape, i).some((j) => grid[j] === animal);
  return { ...p, grid, marks, mistakes: p.mistakes + (clash ? 1 : 0) };
}

/** Toggle a small pencil mark for `animal` in empty cell `i`. */
export function toggleMark(p: PlayState, i: number, animal: number): PlayState {
  if (p.givens[i] || p.grid[i] >= 0) return p;
  const marks = p.marks.slice();
  marks[i] ^= 1 << animal;
  return { ...p, marks };
}

/** Units through cell `i` that are now full with no clash (for the little sparkle). */
export function completedUnits(s: Shape, g: readonly number[], i: number): Unit[] {
  return units(s).filter((u) => u.cells.includes(i) && u.cells.every((j) => g[j] >= 0) && new Set(u.cells.map((j) => g[j])).size === s.n);
}

/**
 * Why a hidden single works: for every other empty cell of the unit, one cell that already holds
 * the animal and sees it (shown as ✕ on the empty cell and a ring on the friend that blocks it).
 */
export function whyHidden(s: Shape, g: readonly number[], st: Step): { blocked: number[]; blockers: number[] } {
  if (st.kind !== 'hidden' || !st.unit) return { blocked: [], blockers: [] };
  const blocked = st.unit.cells.filter((i) => i !== st.cell && g[i] < 0);
  const blockers = new Set<number>();
  for (const i of blocked) {
    const b = peers(s, i).find((j) => g[j] === st.animal);
    if (b !== undefined) blockers.add(b);
  }
  return { blocked, blockers: [...blockers] };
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

/** A random full grid, or null if none was found within `budget` tries (some room maps have none). */
export function randomFull(s: Shape, r: () => number, budget = 200000): number[] | null {
  const g = Array(s.n * s.n).fill(-1);
  let left = budget;
  const go = (): boolean => {
    if (--left < 0) return false;
    let best = -1;
    let bestC: number[] = [];
    for (let i = 0; i < g.length; i++) {
      if (g[i] >= 0) continue;
      const c = candidates(s, g, i);
      if (c.length === 0) return false;
      if (best < 0 || c.length < bestC.length) {
        best = i;
        bestC = c;
      }
    }
    if (best < 0) return true;
    for (const a of shuffle(bestC, r)) {
      g[best] = a;
      if (go()) return true;
    }
    g[best] = -1;
    return false;
  };
  return go() ? g : null;
}

/** A random map of `n` connected rooms of `n` cells (letters 'a'..), or null. */
export function randomRooms(n: number, r: () => number): string | null {
  const room = Array(n * n).fill(-1);
  const nb = (i: number) => [i - n, i + n, i % n ? i - 1 : -1, (i + 1) % n ? i + 1 : -1].filter((j) => j >= 0 && j < n * n);
  for (let id = 0; id < n; id++) {
    const seed = room.indexOf(-1);
    room[seed] = id;
    const mine = [seed];
    while (mine.length < n) {
      const front = [...new Set(mine.flatMap(nb))].filter((j) => room[j] < 0);
      if (!front.length) return null;
      const j = front[Math.floor(r() * front.length)];
      room[j] = id;
      mine.push(j);
    }
  }
  const text = room.map((v) => String.fromCharCode(97 + v)).join('');
  return roomsValid(makeShape({ n, rooms: text })) ? text : null;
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
