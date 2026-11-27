import type { LabStars } from '../../types';

/**
 * 보물섬 탐험: pure rules + a no-guess solver (React-free, checked by vitest).
 *
 * A board is w x h sand squares; some hide crabs. Digging a safe square shows how many crabs
 * hide in the 8 squares around it; a 0 opens its whole sandy area. The first dig is always the
 * X-marked start square, which has no crab around it, so it always opens an area.
 */

/** Puzzle data for one stage (the stage list stores these). */
export interface Puzzle {
  w: number;
  h: number;
  /** Crab squares (index = row * w + col). */
  crabs: readonly number[];
  /** The X-marked first dig: a 0 square. */
  start: number;
}

/**
 * How clever the reasoning must be:
 *  1 = one number at a time ("this 1 already has its crab, so the rest are safe"),
 *  2 = also two neighbouring numbers together (subset rule) and the crabs-left counter.
 */
export type Level = 1 | 2;

export const neighbours = (w: number, h: number, i: number): number[] => {
  const x = i % w;
  const y = Math.floor(i / w);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h) out.push(ny * w + nx);
    }
  return out;
};

/** Crab count around every square (crab squares get -1). */
export function numbers(p: Puzzle): number[] {
  const crab = new Set(p.crabs);
  return Array.from({ length: p.w * p.h }, (_, i) => (crab.has(i) ? -1 : neighbours(p.w, p.h, i).filter((n) => crab.has(n)).length));
}

export interface PlayState {
  dug: boolean[];
  flags: boolean[];
  /** Crabs dug by mistake: shown and treated as found. */
  pinched: boolean[];
}

export const fresh = (p: Puzzle): PlayState => {
  const n = p.w * p.h;
  return { dug: Array(n).fill(false), flags: Array(n).fill(false), pinched: Array(n).fill(false) };
};

export const started = (s: PlayState) => s.dug.some(Boolean);

export type DigResult = 'none' | 'one' | 'area' | 'crab';

/** Dig a square. Zeros flood-open their area (flags inside a flooded area are lifted). */
export function dig(p: Puzzle, s: PlayState, i: number, nums = numbers(p)): { state: PlayState; result: DigResult; opened: number[] } {
  if (s.dug[i] || s.flags[i] || s.pinched[i]) return { state: s, result: 'none', opened: [] };
  if (nums[i] < 0) {
    const pinched = s.pinched.slice();
    pinched[i] = true;
    return { state: { ...s, pinched }, result: 'crab', opened: [i] };
  }
  const dug = s.dug.slice();
  const flags = s.flags.slice();
  const opened: number[] = [];
  const queue = [i];
  dug[i] = true;
  flags[i] = false;
  while (queue.length) {
    const c = queue.shift()!;
    opened.push(c);
    if (nums[c] !== 0) continue;
    for (const n of neighbours(p.w, p.h, c)) {
      if (dug[n] || nums[n] < 0) continue;
      dug[n] = true;
      flags[n] = false;
      queue.push(n);
    }
  }
  return { state: { ...s, dug, flags }, result: opened.length > 1 ? 'area' : 'one', opened };
}

export function toggleFlag(s: PlayState, i: number): PlayState {
  if (s.dug[i] || s.pinched[i]) return s;
  const flags = s.flags.slice();
  flags[i] = !flags[i];
  return { ...s, flags };
}

/** Solved when every safe square is dug. */
export const won = (p: Puzzle, s: PlayState) => {
  const crab = new Set(p.crabs);
  return s.dug.every((d, i) => d || crab.has(i));
};

/** Crabs not yet flagged or pinched (what the counter shows; can go below 0 with extra flags). */
export const crabsLeft = (p: Puzzle, s: PlayState) => p.crabs.length - s.flags.filter(Boolean).length - s.pinched.filter(Boolean).length;

/** ★★★ with no slips and no hints, ★★ with one, ★ otherwise. */
export function starsFor(slips: number): LabStars {
  return slips <= 0 ? 3 : slips === 1 ? 2 : 1;
}

// ---------------------------------------------------------------- deduction

export type Rule = 'zero' | 'full' | 'pair' | 'count';
export interface Step {
  /** Squares proven safe / proven crabs by this step. */
  safe: number[];
  crab: number[];
  rule: Rule;
  /** The dug number square(s) the reasoning is about (for the hint glow). */
  because: number[];
}

/**
 * One reasoning step from what a player can see: the dug numbers plus `known` crabs.
 * Returns null when nothing more can be proven at this level.
 */
export function deduce(p: Puzzle, dug: readonly boolean[], known: readonly boolean[], level: Level, nums = numbers(p)): Step | null {
  type C = { cell: number; unk: number[]; need: number };
  const cons: C[] = [];
  for (let c = 0; c < dug.length; c++) {
    if (!dug[c] || nums[c] <= 0) continue;
    const ns = neighbours(p.w, p.h, c);
    const unk = ns.filter((n) => !dug[n] && !known[n]);
    if (!unk.length) continue;
    cons.push({ cell: c, unk, need: nums[c] - ns.filter((n) => known[n]).length });
  }
  for (const k of cons) {
    if (k.need === 0) return { safe: k.unk, crab: [], rule: 'zero', because: [k.cell] };
    if (k.need === k.unk.length) return { safe: [], crab: k.unk, rule: 'full', because: [k.cell] };
  }
  if (level < 2) return null;
  for (const a of cons)
    for (const b of cons) {
      if (a === b || a.unk.length >= b.unk.length) continue;
      if (!a.unk.every((x) => b.unk.includes(x))) continue;
      const rest = b.unk.filter((x) => !a.unk.includes(x));
      const need = b.need - a.need;
      if (need === 0) return { safe: rest, crab: [], rule: 'pair', because: [a.cell, b.cell] };
      if (need === rest.length) return { safe: [], crab: rest, rule: 'pair', because: [a.cell, b.cell] };
    }
  const unknown = dug.map((d, i) => !d && !known[i]);
  const left = p.crabs.length - known.filter(Boolean).length;
  const cells = unknown.flatMap((u, i) => (u ? [i] : []));
  if (cells.length && left === 0) return { safe: cells, crab: [], rule: 'count', because: [] };
  if (cells.length && left === cells.length) return { safe: [], crab: cells, rule: 'count', because: [] };
  return null;
}

export interface SolveReport {
  solved: boolean;
  /** Squares opened by the first (X) dig. */
  firstOpen: number;
  /** Reasoning steps used, by rule. */
  rules: Record<Rule, number>;
  steps: number;
}

/** Plays the stage from the X square using only proven moves. solved = no guessing needed. */
export function solve(p: Puzzle, level: Level): SolveReport {
  const nums = numbers(p);
  const rules: Record<Rule, number> = { zero: 0, full: 0, pair: 0, count: 0 };
  if (nums[p.start] !== 0) return { solved: false, firstOpen: 0, rules, steps: 0 };
  let s = fresh(p);
  const first = dig(p, s, p.start, nums);
  s = first.state;
  const known = Array(p.w * p.h).fill(false) as boolean[];
  let steps = 0;
  while (!won(p, s)) {
    const step = deduce(p, s.dug, known, level, nums);
    if (!step) return { solved: false, firstOpen: first.opened.length, rules, steps };
    steps++;
    rules[step.rule]++;
    for (const c of step.crab) {
      if (nums[c] >= 0) throw new Error('solver proved a safe square is a crab');
      known[c] = true;
    }
    for (const c of step.safe) {
      if (nums[c] < 0) throw new Error('solver proved a crab square is safe');
      s = dig(p, s, c, nums).state;
    }
  }
  return { solved: true, firstOpen: first.opened.length, rules, steps };
}

// ---------------------------------------------------------------- hint

export type Hint =
  | { kind: 'start'; cell: number }
  | { kind: 'wrongFlag'; cell: number }
  | { kind: 'safe'; cell: number; because: number[] }
  | { kind: 'crab'; cell: number; because: number[] };

/**
 * One next step for the player: first fix a wrong flag, else a square that is surely safe
 * (preferred) or surely a crab that is not flagged yet. Uses the strongest reasoning.
 */
export function hint(p: Puzzle, s: PlayState): Hint | null {
  if (!started(s)) return { kind: 'start', cell: p.start };
  const nums = numbers(p);
  const wrong = s.flags.findIndex((f, i) => f && nums[i] >= 0);
  if (wrong >= 0) return { kind: 'wrongFlag', cell: wrong };
  if (won(p, s)) return null;
  const known = s.pinched.slice();
  let crabStep: Hint | null = null;
  for (let guard = 0; guard < p.w * p.h; guard++) {
    const step = deduce(p, s.dug, known, 2, nums);
    if (!step) break;
    if (step.safe.length) return { kind: 'safe', cell: step.safe[0], because: step.because };
    const unflagged = step.crab.find((c) => !s.flags[c]);
    if (unflagged !== undefined && !crabStep) crabStep = { kind: 'crab', cell: unflagged, because: step.because };
    for (const c of step.crab) known[c] = true;
  }
  if (crabStep) return crabStep;
  // Should not happen on a checked stage; fall back to any safe square next to a dug one.
  const crab = new Set(p.crabs);
  const any = s.dug.findIndex((d, i) => !d && !crab.has(i));
  return any >= 0 ? { kind: 'safe', cell: any, because: [] } : null;
}

// ---------------------------------------------------------------- generator (used by the script)

/** Small seeded RNG so the generator is repeatable. */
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

export interface GenSpec {
  w: number;
  h: number;
  crabs: number;
  /** Reasoning allowed. */
  level: Level;
  /** For level 2: at least this many pair/count steps must be needed (so it really uses them). */
  minPair?: number;
  /** First dig opens at most this share of the safe squares. */
  maxOpenShare?: number;
  /** First dig opens at least this many squares. */
  minOpen?: number;
}

/** Random layouts until one is solvable from its X square without guessing and fits the spec. */
export function generate(spec: GenSpec, seed: number, tries = 20000): Puzzle | null {
  const r = rng(seed);
  const n = spec.w * spec.h;
  for (let t = 0; t < tries; t++) {
    const sx = 1 + Math.floor(r() * (spec.w - 2));
    const sy = 1 + Math.floor(r() * (spec.h - 2));
    const start = sy * spec.w + sx;
    const banned = new Set([start, ...neighbours(spec.w, spec.h, start)]);
    const pool = Array.from({ length: n }, (_, i) => i).filter((i) => !banned.has(i));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const p: Puzzle = { w: spec.w, h: spec.h, crabs: pool.slice(0, spec.crabs).sort((a, b) => a - b), start };
    const rep = solve(p, spec.level);
    if (!rep.solved) continue;
    const safe = n - spec.crabs;
    if (rep.firstOpen > safe * (spec.maxOpenShare ?? 0.6)) continue;
    if (rep.firstOpen < (spec.minOpen ?? 4)) continue;
    // Leave real digging to do after the X: at least 3 safe squares still buried.
    if (rep.firstOpen > safe - 3) continue;
    if (spec.level === 2) {
      if (solve(p, 1).solved) continue;
      if (rep.rules.pair + rep.rules.count < (spec.minPair ?? 1)) continue;
    }
    return p;
  }
  return null;
}
