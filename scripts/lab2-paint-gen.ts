/**
 * Generates the 물감 병 정리 (lab game `paint`) stages. Run: npx vite-node scripts/lab2-paint-gen.ts [--report]
 * Prints the rows to paste into src/lab2/games/paint/stages.ts. Seeded, so the output is stable.
 * `--report` instead checks the stages in stages.ts: fewest pours, dead-end opening pours and how often
 * random play gets stuck (a rough "how forgiving is it" number).
 */
import { COLOUR_LETTERS, checkPour, deadEnd, isComplete, moves, parseBottles, parseTags, pour, solve, type Move, type Puzzle } from '../src/lab2/games/paint/model';
import { stages } from '../src/lab2/games/paint/stages';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every legal pour (not de-duplicated: what a child can actually tap). */
function allPours(p: Puzzle): Move[] {
  const out: Move[] = [];
  for (let from = 0; from < p.bottles.length; from++) for (let to = 0; to < p.bottles.length; to++) if (checkPour(p, from, to) === 'ok') out.push({ from, to });
  return out;
}

/** Opening pours that are an instant dead end. */
export const deadOpenings = (p: Puzzle) => allPours(p).filter((m) => deadEnd(pour(p, m.from, m.to), 200000)).length;

/** Share of random playthroughs (avoiding pours that undo the last one) that reach a dead end. */
export function randomStuck(p: Puzzle, runs: number, seed: number): number {
  const r = rng(seed);
  let stuck = 0;
  for (let k = 0; k < runs; k++) {
    let q = p;
    for (let step = 0; step < 60; step++) {
      const ms = moves(q);
      if (!ms.length) break;
      const m = ms[Math.floor(r() * ms.length)];
      q = pour(q, m.from, m.to);
      if (deadEnd(q, 20000)) { stuck++; break; }
      if (q.bottles.every((b) => !b.length || isComplete(b, q.cap))) break;
    }
  }
  return stuck / runs;
}

interface Spec { name: string; cap: number; colours: number; empties: number; tags?: number; min: number; max: number; seed: number; safe?: boolean; maxDead?: number }

function make(spec: Spec) {
  const r = rng(spec.seed);
  for (let tries = 0; tries < 20000; tries++) {
    const units: number[] = [];
    for (let c = 0; c < spec.colours; c++) for (let i = 0; i < spec.cap; i++) units.push(c);
    for (let i = units.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [units[i], units[j]] = [units[j], units[i]];
    }
    const bottles: number[][] = [];
    for (let c = 0; c < spec.colours; c++) bottles.push(units.slice(c * spec.cap, (c + 1) * spec.cap));
    // No bottle starts one colour.
    if (bottles.some((b) => new Set(b).size === 1)) continue;
    for (let e = 0; e < spec.empties; e++) bottles.push([]);
    let tags: number[] | undefined;
    if (spec.tags) {
      // Name-tag bottles go last; each takes a different colour.
      const pick = [...Array(spec.colours).keys()].sort(() => r() - 0.5).slice(0, spec.tags);
      tags = bottles.map(() => -1);
      for (const t of pick) { bottles.push([]); tags.push(t); }
    }
    const p: Puzzle = tags ? { cap: spec.cap, bottles, tags } : { cap: spec.cap, bottles };
    const s = solve(p, 2_000_000);
    if (!s || s.par < spec.min || s.par > spec.max) continue;
    if ((spec.safe || spec.maxDead !== undefined) && deadOpenings(p) > (spec.maxDead ?? 0)) continue;
    const tagStr = tags ? tags.map((t) => (t < 0 ? '.' : COLOUR_LETTERS[t])).join('') : undefined;
    return { rows: bottles.map((b) => b.map((c) => COLOUR_LETTERS[c]).join('')), tags: tagStr, par: s.par, p };
  }
  throw new Error(`no stage for ${JSON.stringify(spec)}`);
}

const specs: Spec[] = [
  // chapter 1 (s4, s5): no opening pour may be a dead end.
  { name: 's4', cap: 3, colours: 3, empties: 2, min: 5, max: 6, seed: 101, safe: true },
  { name: 's5', cap: 4, colours: 3, empties: 2, min: 6, max: 8, seed: 102, safe: true },
  // chapter 2 알록달록: still forgiving.
  { name: 's6', cap: 4, colours: 4, empties: 2, min: 8, max: 9, seed: 201, safe: true },
  { name: 's7', cap: 4, colours: 4, empties: 2, min: 9, max: 10, seed: 202, safe: true },
  { name: 's8', cap: 4, colours: 5, empties: 2, min: 10, max: 11, seed: 203, safe: true },
  { name: 's9', cap: 4, colours: 5, empties: 2, min: 11, max: 12, seed: 204, safe: true },
  { name: 's10', cap: 4, colours: 5, empties: 2, min: 12, max: 13, seed: 205 },
  // chapter 3 숨은 물감 (hidden layers; the screen hides them).
  { name: 's11', cap: 3, colours: 4, empties: 2, min: 7, max: 8, seed: 301, safe: true },
  { name: 's12', cap: 4, colours: 4, empties: 2, min: 8, max: 9, seed: 302, safe: true },
  { name: 's13', cap: 4, colours: 5, empties: 2, min: 10, max: 11, seed: 303, safe: true },
  { name: 's14', cap: 4, colours: 5, empties: 2, min: 11, max: 12, seed: 304 },
  { name: 's15', cap: 4, colours: 6, empties: 2, min: 13, max: 14, seed: 305 },
  // chapter 4 이름표 병: one free empty + name-tag bottles.
  { name: 's16', cap: 3, colours: 4, empties: 1, tags: 1, min: 7, max: 9, seed: 401, safe: true },
  { name: 's17', cap: 4, colours: 4, empties: 1, tags: 1, min: 8, max: 10, seed: 402, safe: true },
  { name: 's18', cap: 4, colours: 5, empties: 1, tags: 1, min: 10, max: 12, seed: 403 },
  { name: 's19', cap: 4, colours: 5, empties: 1, tags: 2, min: 11, max: 13, seed: 404 },
  { name: 's20', cap: 4, colours: 6, empties: 1, tags: 2, min: 13, max: 15, seed: 405 },
  // chapter 5 빈 병 하나: only one empty bottle. Dead ends are the lesson here.
  { name: 's21', cap: 3, colours: 4, empties: 1, min: 7, max: 9, seed: 501, maxDead: 1 },
  { name: 's22', cap: 4, colours: 4, empties: 1, min: 9, max: 11, seed: 502, maxDead: 1 },
  { name: 's23', cap: 4, colours: 5, empties: 1, min: 11, max: 13, seed: 503, maxDead: 1 },
  { name: 's24', cap: 4, colours: 5, empties: 1, min: 13, max: 15, seed: 504, maxDead: 1 },
  { name: 's25', cap: 4, colours: 6, empties: 1, min: 14, max: 17, seed: 505, maxDead: 2 },
  // chapter 6 물감 장인: everything together.
  { name: 's26', cap: 4, colours: 6, empties: 2, min: 14, max: 16, seed: 601 },
  { name: 's27', cap: 4, colours: 6, empties: 1, tags: 1, min: 15, max: 17, seed: 602, maxDead: 0 },
  { name: 's28', cap: 4, colours: 7, empties: 2, min: 16, max: 19, seed: 603 },
  { name: 's29', cap: 4, colours: 6, empties: 1, tags: 2, min: 16, max: 19, seed: 604 },
  { name: 's30', cap: 4, colours: 7, empties: 2, min: 19, max: 22, seed: 605 },
];

if (process.argv.includes('--report')) {
  for (const s of stages) {
    const p: Puzzle = { cap: s.cap, bottles: parseBottles(s.bottles), tags: parseTags(s.tags, s.bottles.length) };
    const t = Date.now();
    const r = solve(p, 2_000_000);
    console.log(s.id.padEnd(4), s.chapter.padEnd(10), `par ${r?.par} (data ${s.par})`, `dead openings ${deadOpenings(p)}/${allPours(p).length}`, `random stuck ${Math.round(randomStuck(p, 40, 7) * 100)}%`, `${Date.now() - t}ms`);
  }
} else {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  for (const spec of specs) {
    if (only.length && !only.includes(spec.name)) continue;
    const t = Date.now();
    const s = make(spec);
    console.log(spec.name, JSON.stringify(s.rows), s.tags ? `tags '${s.tags}'` : '', 'par', s.par, `dead ${deadOpenings(s.p)}`, `stuck ${Math.round(randomStuck(s.p, 40, 7) * 100)}%`, `${Date.now() - t}ms`);
  }
}
