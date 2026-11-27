/**
 * Generates the 숲속 캠핑 (lab2 tents) stages for chapters 2-6:
 * `npx vite-node scripts/lab2-tents-gen.ts [seedBase]`.
 * Prints puzzles that have exactly one answer and that the logic solver finishes with no
 * guessing, graded by how many "line" / "paired" deductions they need. Paste the output into
 * src/lab2/games/tents/puzzles.ts (the stage data is fixed, so play is always the same).
 * Chapter 1 is hand-made. Twists: W stream water (chapter 3), M mushrooms and G a friend's tent
 * that is already pitched (chapter 4), all of them in chapter 6.
 */
import { countSolutions, format, logicSolve, parse, randomBoard, rng, stream } from '../src/lab2/games/tents/model';

interface Spec {
  ch: number;
  rows: number;
  cols: number;
  trees: number;
  min: number;
  max: number;
  /** Highest rule level allowed: 1 = only the basic rules. */
  level: 1 | 2;
  water?: boolean;
  rocks?: number;
  given?: number;
  /** For teaching stages: the exact number of 'line' steps (and no 'paired'). */
  lineSteps?: number;
}

const SPECS: Spec[] = [
  // 2 넓은 숲: bigger boards, basic rules only; the helper ✕ arrives.
  { ch: 2, rows: 6, cols: 6, trees: 6, level: 1, min: 0, max: 0 },
  { ch: 2, rows: 6, cols: 6, trees: 7, level: 1, min: 0, max: 0 },
  { ch: 2, rows: 6, cols: 6, trees: 7, level: 1, min: 0, max: 0 },
  { ch: 2, rows: 6, cols: 6, trees: 8, level: 1, min: 0, max: 0 },
  { ch: 2, rows: 7, cols: 7, trees: 9, level: 1, min: 0, max: 0 },
  // 3 시냇가: a stream; teaches counting a line (one 'line' step first).
  { ch: 3, rows: 5, cols: 5, trees: 4, level: 2, min: 2, max: 2, water: true, lineSteps: 1 },
  { ch: 3, rows: 5, cols: 5, trees: 5, level: 2, min: 2, max: 2, water: true, lineSteps: 1 },
  { ch: 3, rows: 6, cols: 6, trees: 6, level: 2, min: 2, max: 4, water: true },
  { ch: 3, rows: 6, cols: 6, trees: 7, level: 2, min: 3, max: 5, water: true },
  { ch: 3, rows: 6, cols: 6, trees: 7, level: 2, min: 4, max: 6, water: true },
  // 4 버섯 언덕: mushrooms and friends' tents.
  { ch: 4, rows: 6, cols: 6, trees: 7, level: 2, min: 3, max: 6, rocks: 2, given: 1 },
  { ch: 4, rows: 6, cols: 6, trees: 8, level: 2, min: 4, max: 7, rocks: 3, given: 1 },
  { ch: 4, rows: 7, cols: 7, trees: 9, level: 2, min: 4, max: 8, rocks: 3, given: 1 },
  { ch: 4, rows: 7, cols: 7, trees: 10, level: 2, min: 5, max: 9, rocks: 3, given: 2 },
  { ch: 4, rows: 7, cols: 7, trees: 11, level: 2, min: 6, max: 10, rocks: 4, given: 2 },
  // 5 반딧불 밤: night, bigger and harder.
  { ch: 5, rows: 7, cols: 7, trees: 10, level: 2, min: 6, max: 10 },
  { ch: 5, rows: 7, cols: 7, trees: 11, level: 2, min: 7, max: 11 },
  { ch: 5, rows: 8, cols: 8, trees: 12, level: 2, min: 7, max: 12 },
  { ch: 5, rows: 8, cols: 8, trees: 13, level: 2, min: 8, max: 14 },
  { ch: 5, rows: 8, cols: 8, trees: 14, level: 2, min: 9, max: 16 },
  // 6 큰 캠핑장: everything together.
  { ch: 6, rows: 8, cols: 8, trees: 12, level: 2, min: 9, max: 16, water: true, rocks: 2, given: 1 },
  { ch: 6, rows: 8, cols: 8, trees: 12, level: 2, min: 10, max: 18, water: true, rocks: 3, given: 1 },
  { ch: 6, rows: 8, cols: 8, trees: 13, level: 2, min: 10, max: 18, rocks: 4, given: 1 },
  { ch: 6, rows: 8, cols: 8, trees: 13, level: 2, min: 11, max: 20, rocks: 3, given: 1 },
  { ch: 6, rows: 8, cols: 8, trees: 14, level: 2, min: 12, max: 99, rocks: 2, given: 1 },
];

const score = (c: Record<string, number>) => c.line * 2 + c.paired;
const base = Number(process.argv[2] ?? 1);
/** Optional: only this spec (0-based), so specs can run in parallel. */
const only = process.argv[3] === undefined ? -1 : Number(process.argv[3]);

function attempt(spec: Spec, seed: number): { grid: string[]; sc: number; counts: Record<string, number> } | null {
  const rand = rng(seed);
  const water = spec.water ? stream(spec.rows, spec.cols, rand) : undefined;
  const raw = randomBoard(spec.rows, spec.cols, spec.trees, rand, water, spec.rocks ?? 0);
  if (!raw) return null;
  const grid = format(raw).map((l) => l.split(''));
  // Pitch `given` friends' tents (chosen at random among the answer tents).
  const tents: [number, number][] = [];
  grid.forEach((row, r) => row.forEach((ch, c) => ch === 'A' && tents.push([r, c])));
  for (let g = 0; g < (spec.given ?? 0); g++) {
    const k = Math.floor(rand() * tents.length);
    const [r, c] = tents.splice(k, 1)[0];
    grid[r][c] = 'G';
  }
  const lines = grid.map((row) => row.join(''));
  const p = parse(lines, true);
  if (spec.ch === 2 && p.rowClues.every((x) => x > 0) && p.colClues.every((x) => x > 0)) return null;
  const r = logicSolve(p, spec.level);
  if (!r.solved) return null;
  if (spec.level === 2 && r.level < 2) return null;
  if (spec.lineSteps !== undefined && (r.counts.line !== spec.lineSteps || r.counts.paired)) return null;
  const sc = score(r.counts);
  if (sc < spec.min || sc > spec.max) return null;
  if (countSolutions(p) !== 1) return null;
  return { grid: lines, sc, counts: r.counts };
}

for (const [n, spec] of SPECS.entries()) {
  if (only >= 0 && n !== only) continue;
  let seed = base * 100000 + n * 1000;
  for (let tries = 0; ; tries++) {
    seed++;
    const got = attempt(spec, seed);
    if (!got) {
      if (tries > 400000) {
        console.log(`  // ch${spec.ch} ${spec.rows}x${spec.cols}: none found`);
        break;
      }
      continue;
    }
    console.log(`  // ch${spec.ch} ${spec.rows}x${spec.cols}, ${spec.trees} trees, seed ${seed}, score ${got.sc} ${JSON.stringify(got.counts)}`);
    console.log(`  ${JSON.stringify(got.grid)},`);
    break;
  }
}
