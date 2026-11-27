import type { LabStars } from '../../types';

/**
 * 반딧불 정원 끄기: pure rules + solver (no React).
 * A board is rows of characters: '#' = lantern on, '.' = lantern off, 'x' = mossy rock (no lantern).
 * Tapping a lantern flips it and its up/down/left/right lantern neighbours. Turn every lantern off.
 */
export interface Board {
  w: number;
  h: number;
  /** true where a lantern stands (false = rock). */
  cells: boolean[];
}

export interface LightsState {
  board: Board;
  on: boolean[];
  taps: number;
}

export function parseRows(rows: readonly string[]): { board: Board; on: boolean[] } {
  const h = rows.length;
  const w = rows[0].length;
  if (rows.some((r) => r.length !== w)) throw new Error('ragged rows');
  const cells: boolean[] = [];
  const on: boolean[] = [];
  for (const row of rows)
    for (const ch of row) {
      if (!'#.x'.includes(ch)) throw new Error(`bad cell ${ch}`);
      cells.push(ch !== 'x');
      on.push(ch === '#');
    }
  return { board: { w, h, cells }, on };
}

export function toRows(board: Board, on: readonly boolean[]): string[] {
  const rows: string[] = [];
  for (let y = 0; y < board.h; y++) {
    let r = '';
    for (let x = 0; x < board.w; x++) {
      const i = y * board.w + x;
      r += !board.cells[i] ? 'x' : on[i] ? '#' : '.';
    }
    rows.push(r);
  }
  return rows;
}

export const start = (rows: readonly string[]): LightsState => ({ ...parseRows(rows), taps: 0 });

/** The lanterns a tap on `i` flips: itself and its 4 neighbours (rocks are skipped). */
export function reach(board: Board, i: number): number[] {
  if (!board.cells[i]) return [];
  const x = i % board.w;
  const y = Math.floor(i / board.w);
  const out = [i];
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= board.w || ny >= board.h) continue;
    const j = ny * board.w + nx;
    if (board.cells[j]) out.push(j);
  }
  return out;
}

export function tap(s: LightsState, i: number): LightsState {
  if (!s.board.cells[i]) return s;
  const on = s.on.slice();
  for (const j of reach(s.board, i)) on[j] = !on[j];
  return { ...s, on, taps: s.taps + 1 };
}

export const litCount = (s: { on: readonly boolean[] }) => s.on.filter(Boolean).length;
export const solved = (s: { on: readonly boolean[] }) => s.on.every((x) => !x);

/**
 * Every set of taps (as sorted index lists) that turns the board fully off, found by Gaussian
 * elimination over GF(2): a particular solution plus every combination of the null space.
 * Returns [] when the board cannot be solved. Boards here are at most 25 cells, so bitmasks fit.
 */
export function allSolutions(board: Board, on: readonly boolean[]): number[][] {
  const ids = board.cells.flatMap((c, i) => (c ? [i] : []));
  const n = ids.length;
  if (n > 30) throw new Error('board too big');
  const col = new Map(ids.map((id, k) => [id, k]));
  // Row k: which taps flip lantern ids[k]; rhs: is it on. The relation is symmetric.
  const rows: { m: number; b: number }[] = ids.map((id) => {
    let m = 0;
    for (const j of reach(board, id)) m |= 1 << col.get(j)!;
    return { m, b: on[id] ? 1 : 0 };
  });
  const pivots: number[] = [];
  let r = 0;
  for (let c = 0; c < n && r < n; c++) {
    const p = rows.findIndex((row, k) => k >= r && (row.m >>> c) & 1);
    if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < n; k++)
      if (k !== r && (rows[k].m >>> c) & 1) {
        rows[k].m ^= rows[r].m;
        rows[k].b ^= rows[r].b;
      }
    pivots.push(c);
    r++;
  }
  for (let k = r; k < n; k++) if (rows[k].b) return [];
  const pivotSet = new Set(pivots);
  const free = [...Array(n).keys()].filter((c) => !pivotSet.has(c));
  const solve = (freeMask: number) => {
    let x = 0;
    free.forEach((c, k) => {
      if ((freeMask >>> k) & 1) x |= 1 << c;
    });
    pivots.forEach((c, k) => {
      // rows[k]: x_c + sum(free vars in row) = b
      let v = rows[k].b;
      for (const f of free) if ((rows[k].m >>> f) & 1 && (x >>> f) & 1) v ^= 1;
      if (v) x |= 1 << c;
    });
    return ids.filter((_, k) => (x >>> k) & 1);
  };
  const out: number[][] = [];
  for (let m = 0; m < 1 << free.length; m++) out.push(solve(m));
  return out;
}

/** The fewest taps that clear the board (ties broken by reading order), or null if unsolvable. */
export function bestSolution(board: Board, on: readonly boolean[]): number[] | null {
  const all = allSolutions(board, on);
  if (!all.length) return null;
  let best = all[0];
  for (const s of all) if (s.length < best.length || (s.length === best.length && s.join() < best.join())) best = s;
  return best;
}

export const parOf = (rows: readonly string[]) => {
  const { board, on } = parseRows(rows);
  return bestSolution(board, on)?.length ?? -1;
};

/**
 * The 줄줄이 끄기 (light chasing) method: going down row by row, tap the lantern right under each
 * lit lantern. Returns the taps in order when that clears the board, or null (a lit lantern
 * above a rock, or lanterns left in the bottom row).
 */
export function chaseSolution(s: { board: Board; on: readonly boolean[] }): number[] | null {
  const { board } = s;
  let cur = { board, on: s.on.slice(), taps: 0 };
  const out: number[] = [];
  for (let y = 0; y < board.h - 1; y++)
    for (let x = 0; x < board.w; x++) {
      const i = y * board.w + x;
      if (!board.cells[i] || !cur.on[i]) continue;
      const below = i + board.w;
      if (!board.cells[below]) return null;
      cur = tap(cur, below);
      out.push(below);
    }
  return solved(cur) ? out : null;
}

/**
 * One gentle next step from the shortest way out of the current state. With `chase`, it follows
 * the row-by-row method whenever that is still a shortest way, so the hint teaches the method.
 * Otherwise it picks the tap of the shortest way that leaves the fewest lanterns lit, so the hint
 * prefers glowing lanterns over sleeping ones.
 */
export function hint(s: LightsState, chase = false): number {
  const best = bestSolution(s.board, s.on);
  if (!best || !best.length) return -1;
  if (chase) {
    const c = chaseSolution(s);
    if (c && c.length === best.length) return c[0];
  }
  let pick = best[0];
  let fewest = Infinity;
  for (const i of best) {
    const lit = litCount(tap(s, i));
    if (lit < fewest) [pick, fewest] = [i, lit];
  }
  return pick;
}

/** Fewest taps still needed from here. */
export const tapsLeft = (s: { board: Board; on: readonly boolean[] }) => bestSolution(s.board, s.on)?.length ?? 0;

/**
 * Can a child clear this board by the plain rule "tap the lantern that turns off the most",
 * whichever of the tied best taps she picks, in exactly `par` taps? (Chapter 1 boards must.)
 */
export function greedyAlwaysSolves(s: LightsState, par: number): boolean {
  if (solved(s)) return s.taps <= par;
  if (s.taps >= par) return false;
  const ids = s.board.cells.flatMap((c, i) => (c ? [i] : []));
  const after = ids.map((i) => litCount(tap(s, i)));
  const low = Math.min(...after);
  if (low >= litCount(s)) return false;
  return ids.every((i, k) => after[k] !== low || greedyAlwaysSolves(tap(s, i), par));
}

/** Is there an order of `taps` along which the lit count never goes up? */
export function calmOrder(s: LightsState, taps: number[]): boolean {
  if (!taps.length) return true;
  return taps.some((i, k) => litCount(tap(s, i)) <= litCount(s) && calmOrder(tap(s, i), taps.filter((_, j) => j !== k)));
}

/**
 * ★★★ at par, ★★ within one wrong tap and its fix (par + 2), ★ otherwise.
 * `extraHints` (hints beyond the free ones) cap the result at ★★.
 */
export function starsFor(taps: number, par: number, extraHints = 0): LabStars {
  const stars: LabStars = taps <= par ? 3 : taps <= par + 2 ? 2 : 1;
  return extraHints > 0 && stars === 3 ? 2 : stars;
}
