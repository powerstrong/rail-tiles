/**
 * Builds the 반딧불 정원 끄기 boards: `npx vite-node scripts/lab2-lights-gen.ts`.
 * For each spec it taps a seeded random set of lanterns on a dark garden and keeps the board only
 * when it fits its chapter's teaching rule, then prints rows to paste into index.ts:
 *  - gentle (chapter 1): "tap the lantern that turns off the most" always clears it in par taps;
 *  - sleepy (chapter 2): every shortest way taps a sleeping (off) lantern, yet some order of it
 *    never raises the lit count, and the plain greedy rule is not enough;
 *  - chase (chapter 3): going down row by row and tapping under each lit lantern clears it, and
 *    that is a shortest way (so the method earns 3 stars).
 * The same rules are checked in model.test.ts.
 */
import { allSolutions, bestSolution, calmOrder, chaseSolution, greedyAlwaysSolves, litCount, parseRows, tap, toRows, type LightsState } from '../src/lab2/games/lights/model';

type Kind = 'gentle' | 'sleepy' | 'chase';
interface Spec { name: string; w: number; h: number; rocks?: number[]; par: number; seed: number; kind: Kind; taps?: number[]; minLit?: number }

const specs: Spec[] = [
  { name: 's1', w: 3, h: 1, par: 1, seed: 1, kind: 'gentle', taps: [1] },
  { name: 's2', w: 3, h: 3, par: 1, seed: 1, kind: 'gentle', taps: [4] },
  { name: 's3', w: 3, h: 3, par: 1, seed: 1, kind: 'gentle', taps: [0] },
  { name: 's4', w: 4, h: 3, par: 2, seed: 4, kind: 'gentle' },
  { name: 's5', w: 4, h: 3, par: 3, seed: 5, kind: 'gentle' },
  { name: 's6', w: 3, h: 3, par: 2, seed: 6, kind: 'sleepy' },
  { name: 's7', w: 4, h: 3, par: 2, seed: 7, kind: 'sleepy' },
  { name: 's8', w: 4, h: 3, par: 3, seed: 8, kind: 'sleepy' },
  { name: 's9', w: 4, h: 4, par: 3, seed: 9, kind: 'sleepy' },
  { name: 's10', w: 4, h: 4, par: 4, seed: 10, kind: 'sleepy' },
  { name: 's11', w: 4, h: 4, par: 3, seed: 11, kind: 'chase' },
  { name: 's12', w: 5, h: 5, par: 4, seed: 12, kind: 'chase' },
  { name: 's13', w: 5, h: 5, rocks: [20, 24], par: 5, seed: 13, kind: 'chase' },
  { name: 's14', w: 5, h: 5, rocks: [12, 20, 24], par: 6, seed: 14, kind: 'chase' },
  { name: 's15', w: 5, h: 5, par: 7, seed: 15, kind: 'chase' },
];

function fits(kind: Kind, s: LightsState, par: number): boolean {
  const best = bestSolution(s.board, s.on);
  if (best?.length !== par) return false;
  const shortest = allSolutions(s.board, s.on).filter((x) => x.length === par);
  if (kind === 'gentle') return greedyAlwaysSolves(s, par);
  if (kind === 'sleepy')
    return !greedyAlwaysSolves(s, par) && shortest.every((x) => x.some((i) => !s.on[i])) && shortest.some((x) => calmOrder(s, x));
  return chaseSolution(s)?.length === par;
}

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
    let found = false;
    for (let attempt = 0; attempt < 20000 && !found; attempt++) {
      let s: LightsState = { ...parseRows(blank), taps: 0 };
      // Chase boards come from taps below the top row, so the row-by-row way is one of the answers.
      const open = s.board.cells.flatMap((c, i) => (c && (spec.kind !== 'chase' || i >= spec.w) ? [i] : []));
      const picks = spec.taps ? [...spec.taps] : [];
      if (!spec.taps) while (picks.length < spec.par) {
        const i = open[Math.floor(rand() * open.length)];
        if (!picks.includes(i)) picks.push(i);
      }
      for (const i of picks) s = tap(s, i);
      s = { ...s, taps: 0 };
      const lit = litCount(s);
      if (lit >= Math.min(open.length - 1, spec.par + 2) && fits(spec.kind, s, spec.par)) {
        console.log(`${spec.name}: ${JSON.stringify(toRows(s.board, s.on))} par ${spec.par} lit ${lit} taps ${bestSolution(s.board, s.on)}`);
        found = true;
      }
      if (spec.taps) break;
    }
    if (!found) console.log(`${spec.name}: FAILED`);
  }
