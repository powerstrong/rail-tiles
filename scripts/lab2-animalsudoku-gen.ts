/**
 * Generates the generated stages of the 동물 친구 스도쿠 lab game and prints them as TS
 * (paste into src/lab2/games/animalsudoku/stages.ts). Seeded, so the output is repeatable.
 *   npx vite-node scripts/lab2-animalsudoku-gen.ts
 */
import { carve, difficulty, formatGrid, logicSolve, randomFull, rng, shapeOf } from '../src/lab2/games/animalsudoku/model';

interface Target { id: string; n: number; blanks: number; q: number; seed: number }
const targets: Target[] = [
  { id: 's4', n: 4, blanks: 7, q: 0.2, seed: 401 },
  { id: 's5', n: 4, blanks: 9, q: 0.4, seed: 501 },
  { id: 's6', n: 4, blanks: 11, q: 0.8, seed: 601 },
  { id: 's7', n: 6, blanks: 12, q: 0.2, seed: 701 },
  { id: 's8', n: 6, blanks: 15, q: 0.4, seed: 801 },
  { id: 's9', n: 6, blanks: 18, q: 0.5, seed: 901 },
  { id: 's10', n: 6, blanks: 20, q: 0.6, seed: 1001 },
  { id: 's11', n: 6, blanks: 21, q: 0.7, seed: 1101 },
  { id: 's12', n: 6, blanks: 22, q: 0.8, seed: 1201 },
  { id: 's13', n: 6, blanks: 23, q: 0.85, seed: 1301 },
  { id: 's14', n: 6, blanks: 24, q: 0.9, seed: 1401 },
  { id: 's15', n: 6, blanks: 25, q: 1, seed: 1501 },
];

for (const t of targets) {
  const s = shapeOf(t.n);
  const r = rng(t.seed);
  const found: { p: string; d: number; hard: number }[] = [];
  for (let k = 0; k < 400 && found.length < 30; k++) {
    const full = randomFull(s, r);
    const g = carve(s, full, t.blanks, r);
    if (!g) continue;
    const steps = logicSolve(s, g)!.steps;
    found.push({ p: formatGrid(g), d: difficulty(s, g), hard: steps.filter((x) => x.kind !== 'last').length });
  }
  found.sort((a, b) => a.d - b.d || a.p.localeCompare(b.p));
  const pick = found[Math.min(found.length - 1, Math.floor(t.q * (found.length - 1)))];
  console.log(`  ${t.id}: '${pick.p}', // n=${t.n} blanks=${t.blanks} difficulty=${pick.d} nonLast=${pick.hard} (of ${found.length})`);
}
