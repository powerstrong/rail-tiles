/**
 * Generates the 물감 병 정리 (lab game `paint`) stages. Run: npx vite-node scripts/lab2-paint-gen.ts
 * Prints the rows to paste into src/lab2/games/paint/stages.ts. Seeded, so the output is stable.
 */
import { COLOUR_LETTERS, isComplete, solve, type Puzzle } from '../src/lab2/games/paint/model';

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

interface Spec { cap: number; colours: number; empties: number; min: number; max: number; seed: number }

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
    // No bottle starts finished, and no bottle is mostly one colour already.
    if (bottles.some((b) => isComplete(b, spec.cap))) continue;
    if (bottles.some((b) => new Set(b).size === 1)) continue;
    for (let e = 0; e < spec.empties; e++) bottles.push([]);
    const p: Puzzle = { cap: spec.cap, bottles };
    const s = solve(p, 2_000_000);
    if (!s || s.par < spec.min || s.par > spec.max) continue;
    return { rows: bottles.map((b) => b.map((c) => COLOUR_LETTERS[c]).join('')), par: s.par };
  }
  throw new Error(`no stage for ${JSON.stringify(spec)}`);
}

const specs: Spec[] = [
  { cap: 3, colours: 2, empties: 1, min: 4, max: 5, seed: 11 },
  { cap: 3, colours: 3, empties: 1, min: 6, max: 7, seed: 12 },
  { cap: 4, colours: 3, empties: 2, min: 6, max: 8, seed: 13 },
  { cap: 4, colours: 4, empties: 2, min: 8, max: 9, seed: 21 },
  { cap: 4, colours: 4, empties: 2, min: 9, max: 10, seed: 22 },
  { cap: 4, colours: 5, empties: 2, min: 10, max: 11, seed: 23 },
  { cap: 4, colours: 5, empties: 2, min: 11, max: 13, seed: 24 },
  { cap: 4, colours: 5, empties: 2, min: 12, max: 14, seed: 25 },
  { cap: 4, colours: 5, empties: 1, min: 12, max: 16, seed: 31 },
  { cap: 4, colours: 6, empties: 2, min: 13, max: 15, seed: 32 },
  { cap: 4, colours: 6, empties: 2, min: 15, max: 17, seed: 33 },
  { cap: 4, colours: 7, empties: 2, min: 16, max: 19, seed: 34 },
  { cap: 4, colours: 7, empties: 2, min: 18, max: 22, seed: 35 },
];
for (const spec of specs) {
  const t = Date.now();
  const s = make(spec);
  console.log(JSON.stringify(s.rows), 'par', s.par, `${Date.now() - t}ms`);
}
