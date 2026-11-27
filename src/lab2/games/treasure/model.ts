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

/**
 * Slips (pinches + paid hints) a board forgives and still gives ★★★: bigger boards forgive more.
 * 5x5 → 1, up to 7x7 → 2, bigger → 3.
 */
export const freeSlips = (cells: number) => (cells <= 25 ? 1 : cells <= 49 ? 2 : 3);

/** ★★★ within the free slips, ★★ with up to two more, ★ otherwise. */
export function starsFor(slips: number, cells = 25): LabStars {
  const free = freeSlips(cells);
  return slips <= free ? 3 : slips <= free + 2 ? 2 : 1;
}

/** Cleared: every safe square dug, and on a flag stage also every crab flagged (or pinched). */
export const cleared = (p: Puzzle, s: PlayState, needFlags = false) =>
  won(p, s) && (!needFlags || p.crabs.every((c) => s.flags[c] || s.pinched[c]));

/**
 * Tapping a dug number whose flags (and pinched crabs) around it already match it digs all its
 * other buried squares at once. Returns null when the counts do not match or nothing is left to dig.
 */
export function chord(p: Puzzle, s: PlayState, i: number, nums = numbers(p)): { state: PlayState; opened: number[]; crab: number } | null {
  if (!s.dug[i] || nums[i] <= 0) return null;
  const ns = neighbours(p.w, p.h, i);
  const marked = ns.filter((n) => s.flags[n] || s.pinched[n]).length;
  const todo = ns.filter((n) => !s.dug[n] && !s.flags[n] && !s.pinched[n]);
  if (marked !== nums[i] || !todo.length) return null;
  let st = s;
  const opened: number[] = [];
  let crab = -1;
  for (const n of todo) {
    const r = dig(p, st, n, nums);
    st = r.state;
    if (r.result === 'crab') crab = n;
    else opened.push(...r.opened);
  }
  return { state: st, opened, crab };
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
  /** Pair rule: the smaller number's buried squares, all shared with the bigger one. */
  zone?: number[];
}

/**
 * One reasoning step from what a player can see: the dug numbers plus `known` crabs.
 * Returns null when nothing more can be proven at this level.
 */
export function deduce(p: Puzzle, dug: readonly boolean[], known: readonly boolean[], level: Level, nums = numbers(p)): Step | null {
  return deduceAll(p, dug, known, level, nums, true)[0] ?? null;
}

/**
 * Every reasoning step available now, simplest rules first (zero/full, then pair, then count).
 * With `first`, stops at the first one found.
 */
export function deduceAll(p: Puzzle, dug: readonly boolean[], known: readonly boolean[], level: Level, nums = numbers(p), first = false): Step[] {
  const out: Step[] = [];
  type C = { cell: number; unk: number[]; need: number };
  const cons: C[] = [];
  for (let c = 0; c < dug.length; c++) {
    if (!dug[c] || nums[c] <= 0) continue;
    const ns = neighbours(p.w, p.h, c);
    const unk = ns.filter((n) => !dug[n] && !known[n]);
    if (!unk.length) continue;
    cons.push({ cell: c, unk, need: nums[c] - ns.filter((n) => known[n]).length });
  }
  const add = (st: Step) => {
    out.push(st);
    return first;
  };
  for (const k of cons) {
    if (k.need === 0 && add({ safe: k.unk, crab: [], rule: 'zero', because: [k.cell] })) return out;
    if (k.need === k.unk.length && add({ safe: [], crab: k.unk, rule: 'full', because: [k.cell] })) return out;
  }
  if (level < 2 || out.length) return out;
  for (const a of cons)
    for (const b of cons) {
      if (a === b || a.unk.length >= b.unk.length) continue;
      if (!a.unk.every((x) => b.unk.includes(x))) continue;
      const rest = b.unk.filter((x) => !a.unk.includes(x));
      const need = b.need - a.need;
      if (need === 0 && add({ safe: rest, crab: [], rule: 'pair', because: [a.cell, b.cell], zone: a.unk })) return out;
      if (need === rest.length && add({ safe: [], crab: rest, rule: 'pair', because: [a.cell, b.cell], zone: a.unk })) return out;
    }
  if (out.length) return out;
  const unknown = dug.map((d, i) => !d && !known[i]);
  const left = p.crabs.length - known.filter(Boolean).length;
  const cells = unknown.flatMap((u, i) => (u ? [i] : []));
  if (cells.length && left === 0) out.push({ safe: cells, crab: [], rule: 'count', because: [] });
  else if (cells.length && left === cells.length) out.push({ safe: [], crab: cells, rule: 'count', because: [] });
  return out;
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
  | { kind: 'start'; cell: number; say: string[] }
  | { kind: 'wrongFlag'; cell: number; say: string[] }
  | { kind: 'safe' | 'crab'; cell: number; because: number[]; rule: Rule; zone?: number[]; say: string[] };

/** Crabs the player can see: correct flags and pinched crabs. */
const visibleKnown = (s: PlayState, nums: number[]) => s.flags.map((f, i) => (f && nums[i] < 0) || s.pinched[i]);

/**
 * One next step for the player, using only what is on the board (dug numbers, correct flags,
 * pinched crabs), so the reason can always be shown. Order: fix a wrong flag, then the simplest
 * rule (one number), preferring a safe square, then a crab to flag; then two numbers together.
 * `say` is the child-friendly reason: one line, or two beats for the two-number rule.
 */
export function hint(p: Puzzle, s: PlayState, needFlags = false): Hint | null {
  if (!started(s)) return { kind: 'start', cell: p.start, say: ['❌ 표시부터 파 봐요!'] };
  const nums = numbers(p);
  const wrong = s.flags.findIndex((f, i) => f && nums[i] >= 0);
  if (wrong >= 0) return { kind: 'wrongFlag', cell: wrong, say: ['이 깃발은 틀렸어요. 🚩로 빼요'] };
  if (cleared(p, s, needFlags)) return null;
  const known = visibleKnown(s, nums);
  const steps = deduceAll(p, s.dug, known, 2, nums);
  const pick = steps.find((st) => st.safe.length) ?? steps.find((st) => st.crab.length);
  if (!pick && won(p, s)) {
    // Flag stage with every safe square dug: the rest are crabs.
    const c = p.crabs.find((x) => !s.flags[x] && !s.pinched[x])!;
    return { kind: 'crab', cell: c, because: [], rule: 'count', say: ['남은 모래는 다 꽃게예요! 🚩 꽂아요'] };
  }
  if (!pick) {
    // Should not happen on a checked stage; fall back to any buried safe square.
    const any = s.dug.findIndex((d, i) => !d && nums[i] >= 0);
    return any >= 0 ? { kind: 'safe', cell: any, because: [], rule: 'count', say: ['반짝이는 칸은 안전해요. 파 봐요!'] } : null;
  }
  const safe = pick.safe.length > 0;
  const cell = safe ? pick.safe[0] : pick.crab.find((c) => !s.flags[c])!;
  return { kind: safe ? 'safe' : 'crab', cell, because: pick.because, rule: pick.rule, zone: pick.zone, say: explain(p, s, known, nums, pick, safe) };
}

/** Korean topic particle after a digit read aloud (1 일은, 2 이는, 4 사는, 5 오는...). */
export const eun = (n: number) => `${n}${[2, 4, 5].includes(n % 10) ? '는' : '은'}`;

function explain(p: Puzzle, s: PlayState, known: boolean[], nums: number[], st: Step, safe: boolean): string[] {
  const info = (c: number) => {
    const ns = neighbours(p.w, p.h, c);
    return { n: nums[c], found: ns.filter((x) => known[x]).length, sand: ns.filter((x) => !s.dug[x] && !known[x]).length };
  };
  if (st.rule === 'zero') {
    const { n } = info(st.because[0]);
    return [`이 ${eun(n)} 꽃게를 벌써 다 찾았어요. 반짝 칸은 안전!`];
  }
  if (st.rule === 'full') {
    const { n, found, sand } = info(st.because[0]);
    return found
      ? [`이 ${eun(n)} 꽃게가 ${n - found}마리 더 있어요. 남은 모래도 ${sand}칸! 다 꽃게 🚩`]
      : [`이 ${n} 둘레 모래가 딱 ${sand}칸! 다 꽃게예요 🚩`];
  }
  if (st.rule === 'pair') {
    const [a, b] = st.because.map(info);
    const needA = a.n - a.found;
    const needB = b.n - b.found;
    return [
      `파란 ${a.n}의 꽃게${needA > 1 ? ` ${needA}마리` : ''}는 동그라미 칸 안에 있어요`,
      safe ? `주황 ${b.n}도 그 꽃게로 끝! 남은 칸은 안전해요` : `주황 ${eun(b.n)} ${needB - needA}마리 더! 남은 칸은 꽃게 🚩`,
    ];
  }
  return safe ? ['꽃게를 다 찾았어요. 남은 모래는 다 안전!'] : ['남은 꽃게 수 = 남은 모래 수! 다 꽃게 🚩'];
}

/**
 * After a pinch: the number that could have warned about this crab from what was on the board
 * just before (one number or two together), or [] when nothing proved it.
 */
export function warnedBy(p: Puzzle, before: PlayState, cell: number): number[] {
  const nums = numbers(p);
  const steps = deduceAll(p, before.dug, visibleKnown(before, nums), 2, nums);
  return steps.find((st) => st.crab.includes(cell))?.because ?? [];
}

/** Next step needs two numbers together (no single-number step is left): used to teach it. */
export function needsPair(p: Puzzle, s: PlayState): Step | null {
  if (!started(s) || won(p, s)) return null;
  const nums = numbers(p);
  const known = visibleKnown(s, nums);
  if (s.flags.some((f, i) => f && nums[i] >= 0)) return null;
  if (deduceAll(p, s.dug, known, 1, nums, true).length) return null;
  const pair = deduceAll(p, s.dug, known, 2, nums).find((st) => st.rule === 'pair');
  return pair ?? null;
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
  /** For level 2: at least this many pair steps must be needed (so it really uses them). */
  minPair?: number;
  /** For level 2: at most this many pair steps (keeps it gentle for a young child). */
  maxPair?: number;
  /** First dig opens at most this share of the safe squares. */
  maxOpenShare?: number;
  /** First dig opens at least this many squares. */
  minOpen?: number;
  /** At least this many reasoning steps after the X. */
  minSteps?: number;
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
    if (rep.steps < (spec.minSteps ?? 0)) continue;
    if (spec.level === 2) {
      if (solve(p, 1).solved) continue;
      // The crabs-left counting rule is never needed; pair steps stay in [minPair, maxPair].
      if (rep.rules.count > 0) continue;
      if (rep.rules.pair < (spec.minPair ?? 1) || rep.rules.pair > (spec.maxPair ?? 99)) continue;
    }
    return p;
  }
  return null;
}
