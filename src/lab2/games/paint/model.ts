import type { LabStars } from '../../types';

/**
 * 물감 병 정리: pure rules and solver (no React).
 * A bottle is a list of colour ids, bottom first. Pouring moves the whole top run of one colour
 * from one bottle onto the same colour (or into an empty bottle), as much as fits.
 * Solved when every colour sits together in one full bottle.
 */
export type Bottle = readonly number[];
export interface Puzzle {
  cap: number;
  bottles: readonly Bottle[];
  /** Name-tag bottles: tags[i] is the only colour bottle i takes (-1 or missing = any colour). */
  tags?: readonly number[];
}
export interface Move {
  from: number;
  to: number;
}

export const top = (b: Bottle) => (b.length ? b[b.length - 1] : -1);

/** Length of the top run of one colour. */
export function topRun(b: Bottle): number {
  if (!b.length) return 0;
  const c = top(b);
  let n = 0;
  for (let i = b.length - 1; i >= 0 && b[i] === c; i--) n++;
  return n;
}

export const isComplete = (b: Bottle, cap: number) => b.length === cap && topRun(b) === cap;

export type PourCheck = 'ok' | 'same' | 'empty' | 'full' | 'color' | 'done' | 'tag';

export const tagOf = (p: Puzzle, i: number) => p.tags?.[i] ?? -1;

/** Why a pour is (not) allowed, so the screen can say it in words. */
export function checkPour(p: Puzzle, from: number, to: number): PourCheck {
  if (from === to) return 'same';
  const a = p.bottles[from];
  const b = p.bottles[to];
  if (!a.length) return 'empty';
  if (isComplete(a, p.cap)) return 'done';
  if (b.length >= p.cap) return 'full';
  const t = tagOf(p, to);
  if (t >= 0 && top(a) !== t) return 'tag';
  if (b.length && top(b) !== top(a)) return 'color';
  return 'ok';
}

/** How many layers a legal pour moves. */
export const pourAmount = (p: Puzzle, from: number, to: number) => Math.min(topRun(p.bottles[from]), p.cap - p.bottles[to].length);

export function pour(p: Puzzle, from: number, to: number): Puzzle {
  const n = pourAmount(p, from, to);
  const c = top(p.bottles[from]);
  const bottles = p.bottles.map((b, i) => (i === from ? b.slice(0, b.length - n) : i === to ? [...b, ...Array(n).fill(c)] : b));
  return p.tags ? { cap: p.cap, bottles, tags: p.tags } : { cap: p.cap, bottles };
}

export function solved(p: Puzzle): boolean {
  const seen = new Set<number>();
  for (const b of p.bottles) {
    if (!b.length) continue;
    if (!isComplete(b, p.cap)) return false;
    if (seen.has(b[0])) return false;
    seen.add(b[0]);
  }
  return true;
}

/** Legal, useful moves (a pour of a whole one-colour bottle into an empty bottle is skipped: it changes nothing). */
export function moves(p: Puzzle): Move[] {
  const out: Move[] = [];
  for (let from = 0; from < p.bottles.length; from++) {
    const a = p.bottles[from];
    if (!a.length || isComplete(a, p.cap)) continue;
    // A one-colour bottle moved into an empty one changes nothing (unless it lands in its own name-tag bottle).
    const uniform = topRun(a) === a.length && tagOf(p, from) < 0;
    const emptyTried = new Set<number>();
    for (let to = 0; to < p.bottles.length; to++) {
      if (checkPour(p, from, to) !== 'ok') continue;
      if (!p.bottles[to].length) {
        const t = tagOf(p, to);
        if ((uniform && t < 0) || emptyTried.has(t)) continue; // empty bottles with the same tag are the same
        emptyTried.add(t);
      }
      out.push({ from, to });
    }
  }
  return out;
}

/** Bottles are interchangeable for the solver, so the key ignores their order. */
export const keyOf = (p: Puzzle) => p.bottles.map((b, i) => `${p.tags && p.tags[i] >= 0 ? `${p.tags[i]}:` : ''}${b.join('')}`).sort().join('|');

/** Admissible estimate: every pour removes at most one colour run in total. */
export function estimate(p: Puzzle): number {
  let runs = 0;
  const colours = new Set<number>();
  for (const b of p.bottles) {
    for (let i = 0; i < b.length; i++) {
      colours.add(b[i]);
      if (i === 0 || b[i] !== b[i - 1]) runs++;
    }
  }
  return runs - colours.size;
}

/** Fewest pours from here (A*). `null` when stuck for good (or past `limit`). `path` is one shortest solution. */
export function solve(p: Puzzle, limit = 400000): { par: number; path: Move[] } | null {
  const r = search(p, limit);
  return r === 'dead' || r === 'limit' ? null : r;
}

/** True only when no pour order can finish from here any more (searched to the end). */
export const deadEnd = (p: Puzzle, limit = 60000) => search(p, limit) === 'dead';

export function search(p: Puzzle, limit: number): { par: number; path: Move[] } | 'dead' | 'limit' {
  if (solved(p)) return { par: 0, path: [] };
  interface Node { p: Puzzle; g: number; f: number; prev: Node | null; move: Move | null }
  const startNode: Node = { p, g: 0, f: estimate(p), prev: null, move: null };
  // Bucket queue: f values are small integers.
  const buckets: Node[][] = [];
  const push = (n: Node) => (buckets[n.f] ??= []).push(n);
  push(startNode);
  const best = new Map<string, number>([[keyOf(p), 0]]);
  let expanded = 0;
  for (let f = startNode.f; f < buckets.length; f++) {
    const bucket = buckets[f];
    while (bucket && bucket.length) {
      const n = bucket.pop()!;
      if (best.get(keyOf(n.p))! < n.g) continue;
      if (solved(n.p)) {
        const path: Move[] = [];
        for (let x: Node | null = n; x && x.move; x = x.prev) path.unshift(x.move);
        return { par: n.g, path };
      }
      if (++expanded > limit) return 'limit';
      for (const m of moves(n.p)) {
        const q = pour(n.p, m.from, m.to);
        const k = keyOf(q);
        const g = n.g + 1;
        const old = best.get(k);
        if (old !== undefined && old <= g) continue;
        best.set(k, g);
        push({ p: q, g, f: g + estimate(q), prev: n, move: m });
      }
    }
  }
  return 'dead';
}

/** One good next pour from here, or null when the bottles are stuck (undo needed). */
export function hint(p: Puzzle): Move | null {
  const r = solve(p);
  return r && r.path.length ? r.path[0] : null;
}

/**
 * The hint button: the next pour of a shortest finish, 'dead' when no order can finish any more
 * (searched to the end), or 'limit' when the search gave up (never said as "stuck").
 */
export function hintFor(p: Puzzle, limit = 60000): Move | 'dead' | 'limit' {
  const r = search(p, limit);
  if (r === 'dead' || r === 'limit') return r;
  return r.path.length ? r.path[0] : 'dead';
}

/** How many undos get from the last state back to one that can still finish (0 when it is not stuck). */
export function undosNeeded(states: readonly Puzzle[], limit = 60000): number {
  for (let k = 0; k < states.length; k++) {
    const q = states[states.length - 1 - k];
    if (solved(q) || !deadEnd(q, limit)) return k;
  }
  return states.length - 1;
}

/** Most pours that still give ★★★ and ★★: honest play gets a little room above the fewest pours. */
export function starLimits(par: number): { three: number; two: number } {
  const three = Math.max(par + 2, Math.ceil(par * 1.2));
  return { three, two: Math.max(three + 2, Math.ceil(par * 1.6)) };
}

/** ★★★ within starLimits().three, ★★ within .two, ★ otherwise. Using a hint caps it at ★★. */
export function starsFor(movesUsed: number, par: number, hinted = false): LabStars {
  const { three, two } = starLimits(par);
  const s: LabStars = movesUsed <= three ? 3 : movesUsed <= two ? 2 : 1;
  return hinted ? (Math.min(s, 2) as LabStars) : s;
}

/** Parse 'RB.R.' style rows used in stage data: one string per bottle, bottom first, letters = colours. */
export const COLOUR_LETTERS = 'RBYGPOKC';
export const parseTags = (tags: string | undefined, n: number): number[] | undefined =>
  tags ? Array.from({ length: n }, (_, i) => (tags[i] && tags[i] !== '.' ? COLOUR_LETTERS.indexOf(tags[i]) : -1)) : undefined;
export function parseBottles(rows: readonly string[]): number[][] {
  return rows.map((r) => [...r].map((ch) => {
    const i = COLOUR_LETTERS.indexOf(ch);
    if (i < 0) throw new Error(`bad colour ${ch}`);
    return i;
  }));
}
