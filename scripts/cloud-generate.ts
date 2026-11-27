/**
 * Rebuild the picture stages and the checked proof traces:
 *   npx vite-node scripts/cloud-generate.ts
 * 1. Every sketch in src/cloud/pictures.ts is solved by single-line logic only. A sketch
 *    that stalls gets the fewest cell flips that make it line-solvable (printed, so the
 *    drawing can be fixed by hand). Line-solvable implies a unique solution.
 * 2. Pictures are ordered gently inside each chapter (the hardest is the boss) and written to
 *    src/cloud/pictures.generated.json.
 * 3. Every stage (the first 30 included) gets a seeded proof trace, replayed here and in vitest.
 */
import { writeFileSync } from 'node:fs';
import { PICTURE_CHAPTERS, type PictureSketch } from '../src/cloud/pictures';
import { cluesOf, countSolutions, isComplete, lines, propagate, solveByLines } from '../src/cloud/model';

const out = (path: string, data: unknown) => writeFileSync(new URL(path, import.meta.url), `${JSON.stringify(data, null, 2)}\n`);

function repair(p: PictureSketch) {
  const rows = p.art.length, cols = p.art[0].length;
  if (p.art.some(r => r.length !== cols)) throw Error(`Ragged sketch: ${p.slug}`);
  const colors = p.art.join('').split('');
  const goalOf = (): number[] => colors.map(c => (c === '.' ? 0 : 1));
  const flips: string[] = [];
  for (;;) {
    const now = propagate(cluesOf(goalOf(), rows, cols));
    if (now.ok) break;
    if (flips.length >= 6) throw Error(`Cannot repair ${p.slug}: ${flips.join(' ')}`);
    let best = { score: -1, cell: -1 };
    for (let cell = 0; cell < colors.length; cell++) {
      if (flips.some(f => f.startsWith(`(${Math.floor(cell / cols)},${cell % cols})`))) continue;
      const goal = goalOf(); goal[cell] = 1 - goal[cell];
      const r = propagate(cluesOf(goal, rows, cols));
      // Prefer flips inside the ambiguous region; they disturb the drawing least.
      const score = r.state.filter(v => v).length + (now.state[cell] ? 0 : .5) + (r.ok ? 1000 : 0);
      if (score > best.score) best = { score, cell };
    }
    const c = best.cell, x = c % cols, y = Math.floor(c / cols);
    if (colors[c] === '.') {
      const near = [c - 1, c + 1, c - cols, c + cols].filter(n => n >= 0 && n < colors.length && colors[n] !== '.' && (Math.abs((n % cols) - x) <= 1));
      colors[c] = near.length ? colors[near[0]] : p.art.join('').replace(/\./g, '')[0];
    } else colors[c] = '.';
    flips.push(`(${y},${x})${colors[c] === '.' ? '-' : '+'}`);
  }
  if (flips.length) console.log(`repaired ${p.slug}: ${flips.join(' ')}`);
  const goal = goalOf(), clues = cluesOf(goal, rows, cols);
  const trace = solveByLines(clues)!;
  // Overlap steps (a line with several placements) are what make a picture think-y.
  const overlap = trace.filter(s => s.line.candidates.length > 1).length;
  const difficulty = Math.round((overlap / trace.length) * 100 + propagate(clues).sweeps * 8 + goal.length / 10);
  return { rows, cols, goal, colors: colors.join(''), difficulty, flips };
}

const pictures = PICTURE_CHAPTERS.flatMap((ch, c) => {
  const made = ch.pictures.map(p => ({ p, ...repair(p) }));
  // Gentle inside the chapter; the hardest picture is the chapter boss.
  made.sort((a, b) => a.difficulty - b.difficulty);
  return made.map((m, k) => ({
    id: `cloud-${m.p.slug}`, number: 31 + c * 10 + k, title: m.p.riddle, answer: m.p.answer,
    rows: m.rows, cols: m.cols, goal: m.goal, colors: m.colors, lesson: ch.tips[k % ch.tips.length],
    difficulty: m.difficulty,
  }));
});
out('../src/cloud/pictures.generated.json', pictures);
for (const p of pictures) console.log(`${String(p.number).padStart(3)} ${p.rows}x${p.cols} d=${p.difficulty} ${p.answer}`);

const { CLOUD_STAGES } = await import('../src/cloud/stages');
const SEED = 0xc10d2026;
let seed = SEED;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32; };
const stages = CLOUD_STAGES.map(stage => {
  if (countSolutions(stage.clues) !== 1 || !solveByLines(stage.clues)) throw Error(`Unproved: ${stage.id}`);
  const state = Array(stage.rows * stage.cols).fill(0);
  const solution: { cell: number; value: number; axis: string; line: number; candidates: number }[] = [];
  while (!isComplete(stage.clues, state)) {
    const choices = lines(stage.clues, state).flatMap(line => line.cells.flatMap((cell, k) => {
      if (state[cell] || !line.candidates.length || !line.candidates.every(p => p[k] === line.candidates[0][k])) return [];
      return [{ cell, value: line.candidates[0][k] ? 1 : 2, axis: line.axis, line: line.index, candidates: line.candidates.length }];
    }));
    if (!choices.length) throw Error(`Stalled: ${stage.id}`);
    const next = choices[Math.floor(random() * choices.length)];
    state[next.cell] = next.value; solution.push(next);
  }
  if (!state.every((v, i) => (v === 1 ? 1 : 0) === stage.goal[i])) throw Error(`Wrong replay: ${stage.id}`);
  return { id: stage.id, solution };
});
out('../src/cloud/proofs.generated.json', { seed: SEED, stages });
console.log(`cloud: ${stages.length} unique puzzles, line-only proof and replay verified; seed=${SEED}`);
