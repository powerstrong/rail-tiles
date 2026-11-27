/**
 * Generates the 숲속 캠핑 (lab2 tents) stages: `npx vite-node scripts/lab2-tents-gen.ts`.
 * Prints puzzles that have exactly one answer and that the logic solver finishes with no
 * guessing, graded by how many "line" / "paired" deductions they need. Paste the output into
 * src/lab2/games/tents/puzzles.ts (the stage data is fixed, so play is always the same).
 */
import { countSolutions, format, logicSolve, randomBoard, rng } from '../src/lab2/games/tents/model';

interface Spec { rows: number; cols: number; trees: number; level: 1 | 2; min: number; max: number }

const SPECS: Spec[] = [
  { rows: 4, cols: 4, trees: 2, level: 1, min: 0, max: 0 },
  { rows: 4, cols: 4, trees: 3, level: 1, min: 0, max: 0 },
  { rows: 5, cols: 5, trees: 4, level: 1, min: 0, max: 0 },
  { rows: 5, cols: 5, trees: 5, level: 1, min: 0, max: 0 },
  { rows: 6, cols: 6, trees: 6, level: 1, min: 0, max: 0 },
  { rows: 6, cols: 6, trees: 7, level: 2, min: 1, max: 2 },
  { rows: 6, cols: 6, trees: 8, level: 2, min: 2, max: 4 },
  { rows: 7, cols: 7, trees: 9, level: 2, min: 2, max: 5 },
  { rows: 7, cols: 7, trees: 10, level: 2, min: 3, max: 6 },
  { rows: 7, cols: 7, trees: 11, level: 2, min: 4, max: 8 },
  { rows: 8, cols: 8, trees: 12, level: 2, min: 4, max: 9 },
  { rows: 8, cols: 8, trees: 13, level: 2, min: 6, max: 11 },
  { rows: 8, cols: 8, trees: 14, level: 2, min: 7, max: 14 },
  { rows: 8, cols: 8, trees: 15, level: 2, min: 9, max: 99 },
];

const score = (c: Record<string, number>) => c.line * 2 + c.paired;
const arg = Number(process.argv[2] ?? 1);
for (const [n, spec] of SPECS.entries()) {
  let seed = arg * 100000 + n * 1000;
  for (;;) {
    seed++;
    const p = randomBoard(spec.rows, spec.cols, spec.trees, rng(seed));
    if (!p) continue;
    if (p.rowClues.every((x) => x > 0) && spec.level === 1 && spec.rows > 4) continue; // keep a 0-line to teach
    const r = logicSolve(p, spec.level);
    if (!r.solved) continue;
    if (spec.level === 2 && r.level < 2) continue;
    const sc = score(r.counts);
    if (sc < spec.min || sc > spec.max) continue;
    if (countSolutions(p) !== 1) continue;
    console.log(`  // ${spec.rows}x${spec.cols}, ${spec.trees} trees, seed ${seed}, score ${sc} ${JSON.stringify(r.counts)}`);
    console.log(`  ${JSON.stringify(format(p))},`);
    break;
  }
}
