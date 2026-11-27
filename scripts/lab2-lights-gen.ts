/**
 * Builds the 반딧불 정원 끄기 boards: `npx vite-node scripts/lab2-lights-gen.ts`.
 * For each spec it taps a seeded random set of lanterns on a dark garden, keeps the board only
 * when the shortest solution really needs `par` taps, and prints rows to paste into stages.ts.
 */
import { bestSolution, parseRows, tap, toRows } from '../src/lab2/games/lights/model';

interface Spec { name: string; w: number; h: number; rocks?: number[]; par: number; seed: number; taps?: number[] }

const specs: Spec[] = [
  { name: 's1', w: 3, h: 1, par: 1, seed: 1, taps: [1] },
  { name: 's2', w: 3, h: 3, par: 1, seed: 1, taps: [4] },
  { name: 's3', w: 3, h: 3, par: 1, seed: 1, taps: [0] },
  { name: 's4', w: 3, h: 3, par: 2, seed: 1, taps: [3, 4] },
  { name: 's5', w: 3, h: 3, par: 3, seed: 1, taps: [0, 5, 7] },
  { name: 's6', w: 4, h: 3, par: 3, seed: 6 },
  { name: 's7', w: 4, h: 4, par: 3, seed: 7 },
  { name: 's8', w: 4, h: 4, par: 4, seed: 8 },
  { name: 's9', w: 4, h: 5, par: 5, seed: 9 },
  { name: 's10', w: 4, h: 4, par: 6, seed: 10 },
  { name: 's11', w: 5, h: 5, par: 4, seed: 11 },
  { name: 's12', w: 5, h: 5, rocks: [6, 18], par: 5, seed: 12 },
  { name: 's13', w: 5, h: 5, par: 6, seed: 13 },
  { name: 's14', w: 5, h: 5, rocks: [0, 4, 12, 20, 24], par: 7, seed: 14 },
  { name: 's15', w: 5, h: 5, par: 8, seed: 15 },
];

function rng(seed: number) {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const spec of specs) {
  const blank = Array.from({ length: spec.h }, (_, y) => Array.from({ length: spec.w }, (_, x) => (spec.rocks?.includes(y * spec.w + x) ? 'x' : '.')).join(''));
  const rand = rng(spec.seed);
  for (let attempt = 0; attempt < 5000; attempt++) {
    let s = { ...parseRows(blank), taps: 0 };
    const open = s.board.cells.flatMap((c, i) => (c ? [i] : []));
    const picks = spec.taps ?? [];
    if (!spec.taps) while (picks.length < spec.par) {
      const i = open[Math.floor(rand() * open.length)];
      if (!picks.includes(i)) picks.push(i);
    }
    for (const i of picks) s = tap(s, i);
    const best = bestSolution(s.board, s.on);
    const lit = s.on.filter(Boolean).length;
    if (best?.length === spec.par && lit >= Math.min(open.length - 1, spec.par + 2)) {
      console.log(`${spec.name}: ${JSON.stringify(toRows(s.board, s.on))} par ${spec.par} lit ${lit} taps ${best}`);
      break;
    }
    if (spec.taps) { console.log(`${spec.name}: FAILED fixed taps`); break; }
  }
}
