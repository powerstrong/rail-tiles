import type { LabStars } from '../../types';

/**
 * 꼬마 주차장: pure rules + solver (no React, so vitest can check every stage).
 *
 * A lot is written as rows of characters:
 *   '.' empty, 'R' the red car (always horizontal, leaves through the exit on the right
 *   side of its row), 'x' a traffic cone (never moves), any other letter = one car.
 * A car is 2 cells long, a truck 3, a bus 4. Cars slide only along their length. One move =
 * sliding one car any distance. The red car is out when its front reaches the right edge.
 */

export interface Car {
  id: string;
  /** Horizontal (true) or vertical. */
  h: boolean;
  len: number;
  /** The fixed coordinate: the row for horizontal cars, the column for vertical ones. */
  fixed: number;
}

export interface Lot {
  w: number;
  h: number;
  /** Cars; cars[0] is always the red car. */
  cars: Car[];
  /** Cone cells (index y * w + x). */
  cones: number[];
}

/** Positions: for each car, x for horizontal or y for vertical. */
export type Pos = number[];

export interface Move {
  car: number;
  /** New position of that car. */
  to: number;
}

export function parseLot(rows: readonly string[]): { lot: Lot; start: Pos } {
  const h = rows.length;
  const w = rows[0].length;
  const cells = new Map<string, number[]>();
  const cones: number[] = [];
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`row ${y} has length ${row.length}, want ${w}`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      if (ch === 'x') return void cones.push(y * w + x);
      const list = cells.get(ch) ?? [];
      list.push(y * w + x);
      cells.set(ch, list);
    });
  });
  if (!cells.has('R')) throw new Error('no red car');
  const ids = ['R', ...[...cells.keys()].filter((k) => k !== 'R').sort()];
  const cars: Car[] = [];
  const start: Pos = [];
  for (const id of ids) {
    const list = cells.get(id)!.sort((a, b) => a - b);
    const xs = list.map((i) => i % w);
    const ys = list.map((i) => Math.floor(i / w));
    const horiz = ys.every((y) => y === ys[0]);
    const vert = xs.every((x) => x === xs[0]);
    const len = list.length;
    if (len < 2 || len > 4) throw new Error(`car ${id} has length ${len}`);
    if (horiz === vert) throw new Error(`car ${id} is not a straight line`);
    const along = horiz ? xs : ys;
    if (along[len - 1] - along[0] !== len - 1) throw new Error(`car ${id} has a gap`);
    if (id === 'R' && !horiz) throw new Error('red car must be horizontal');
    cars.push({ id, h: horiz, len, fixed: horiz ? ys[0] : xs[0] });
    start.push(along[0]);
  }
  return { lot: { w, h, cars, cones }, start };
}

/** Cells a car covers. */
export function carCells(lot: Lot, c: number, p: number): number[] {
  const car = lot.cars[c];
  const out: number[] = [];
  for (let k = 0; k < car.len; k++) out.push(car.h ? car.fixed * lot.w + p + k : (p + k) * lot.w + car.fixed);
  return out;
}

/** Occupancy grid: -1 empty, -2 cone, otherwise car index. */
export function occupancy(lot: Lot, pos: Pos): Int8Array {
  const g = new Int8Array(lot.w * lot.h).fill(-1);
  for (const i of lot.cones) g[i] = -2;
  pos.forEach((p, c) => {
    for (const i of carCells(lot, c, p)) g[i] = c;
  });
  return g;
}

/** How far car `c` can go: [lowest position, highest position] it can reach in one slide. */
export function range(lot: Lot, pos: Pos, c: number, g = occupancy(lot, pos)): [number, number] {
  const car = lot.cars[c];
  const limit = car.h ? lot.w : lot.h;
  const at = (q: number) => (car.h ? car.fixed * lot.w + q : q * lot.w + car.fixed);
  let lo = pos[c];
  while (lo - 1 >= 0 && g[at(lo - 1)] === -1) lo--;
  let hi = pos[c];
  while (hi + car.len < limit && g[at(hi + car.len)] === -1) hi++;
  return [lo, hi];
}

export function apply(pos: Pos, m: Move): Pos {
  const next = pos.slice();
  next[m.car] = m.to;
  return next;
}

export const isOut = (lot: Lot, pos: Pos) => pos[0] + lot.cars[0].len === lot.w;

/** Every legal one-slide move. */
export function moves(lot: Lot, pos: Pos): Move[] {
  const g = occupancy(lot, pos);
  const out: Move[] = [];
  for (let c = 0; c < lot.cars.length; c++) {
    const [lo, hi] = range(lot, pos, c, g);
    for (let to = lo; to <= hi; to++) if (to !== pos[c]) out.push({ car: c, to });
  }
  return out;
}

/** A state as one number (positions are below 8, so base 8; up to 17 cars stays exact). */
const key = (pos: Pos) => {
  let k = 0;
  for (let i = 0; i < pos.length; i++) k = k * 8 + pos[i];
  return k;
};

/**
 * Breadth-first search for the fewest moves to get the red car out.
 * Returns the move list, or null when the red car is stuck for good.
 */
export function solve(lot: Lot, start: Pos, maxStates = 400_000): Move[] | null {
  if (isOut(lot, start)) return [];
  const prev = new Map<number, { from: number; move: Move } | null>([[key(start), null]]);
  let frontier: Pos[] = [start];
  while (frontier.length) {
    const next: Pos[] = [];
    for (const pos of frontier) {
      const k = key(pos);
      for (const m of moves(lot, pos)) {
        const np = apply(pos, m);
        const nk = key(np);
        if (prev.has(nk)) continue;
        prev.set(nk, { from: k, move: m });
        if (isOut(lot, np)) {
          const path: Move[] = [];
          let cur: number = nk;
          for (let step = prev.get(cur); step; step = prev.get(cur)) {
            path.unshift(step.move);
            cur = step.from;
          }
          return path;
        }
        next.push(np);
      }
      if (prev.size > maxStates) return null;
    }
    frontier = next;
  }
  return null;
}

/** One next step on a shortest way out from here, for the hint. */
export function hint(lot: Lot, pos: Pos): Move | null {
  const path = solve(lot, pos);
  return path && path.length ? path[0] : null;
}

/** ★★★ at par, ★★ within a few extra moves, ★ otherwise. */
export function starsFor(moves: number, par: number): LabStars {
  if (moves <= par) return 3;
  return moves <= par + Math.max(2, Math.ceil(par / 2)) ? 2 : 1;
}

/** The two-star limit, shown to the player. */
export const twoStarLimit = (par: number) => par + Math.max(2, Math.ceil(par / 2));

/** Rows back from a lot + positions (for the generator and tests). */
export function toRows(lot: Lot, pos: Pos): string[] {
  const g = occupancy(lot, pos);
  const rows: string[] = [];
  for (let y = 0; y < lot.h; y++) {
    let r = '';
    for (let x = 0; x < lot.w; x++) {
      const v = g[y * lot.w + x];
      r += v === -1 ? '.' : v === -2 ? 'x' : lot.cars[v].id;
    }
    rows.push(r);
  }
  return rows;
}

/** Every state reachable from `start` (moves are reversible, so this is the whole puzzle family). */
export function component(lot: Lot, start: Pos, maxStates = 200_000): Pos[] | null {
  const seen = new Set<number>([key(start)]);
  const all: Pos[] = [start];
  for (let i = 0; i < all.length; i++) {
    for (const m of moves(lot, all[i])) {
      const np = apply(all[i], m);
      const k = key(np);
      if (seen.has(k)) continue;
      seen.add(k);
      all.push(np);
      if (all.length > maxStates) return null;
    }
  }
  return all;
}

/** Distance (moves) to the exit for every state in a component, by BFS from all solved states. */
export function hardestIn(lot: Lot, states: Pos[]): { pos: Pos; dist: number } {
  const dist = new Map<number, number>();
  let frontier = states.filter((p) => isOut(lot, p));
  for (const p of frontier) dist.set(key(p), 0);
  let best = { pos: frontier[0], dist: 0 };
  for (let d = 1; frontier.length; d++) {
    const next: Pos[] = [];
    for (const p of frontier) {
      for (const m of moves(lot, p)) {
        const np = apply(p, m);
        const k = key(np);
        if (dist.has(k)) continue;
        dist.set(k, d);
        next.push(np);
        best = { pos: np, dist: d };
      }
    }
    frontier = next;
  }
  return best;
}

/** Nothing stands between the red car and the exit (it can drive out in one slide). */
export function roadClear(lot: Lot, pos: Pos): boolean {
  return range(lot, pos, 0)[1] === lot.w - lot.cars[0].len;
}

/** Stars for a finished try: a hint on the way caps them at 2. */
export const finalStars = (moves: number, par: number, hinted: boolean): LabStars => (hinted ? (Math.min(2, starsFor(moves, par)) as LabStars) : starsFor(moves, par));
