/**
 * Generates the generated stages of the 동물 친구 스도쿠 lab game and prints them as TS
 * (paste the puzzle / rooms into the stage list in src/lab2/games/animalsudoku/index.ts).
 * Seeded, so the output is repeatable. Every result is unique and solvable with singles only;
 * model.test.ts checks that again.
 *   npx vite-node scripts/lab2-animalsudoku-gen.ts            all targets
 *   npx vite-node scripts/lab2-animalsudoku-gen.ts j1 j2      only these ids
 * Stages s4-s15 were made by the first version of this script (plain 2×2 / 2×3 rooms) and are
 * kept as they are.
 */
import { type ShapeSpec, carve, countSolutions, difficulty, formatGrid, logicSolve, makeShape, randomFull, randomRooms, rng } from '../src/lab2/games/animalsudoku/model';

interface Target {
  id: string;
  spec: ShapeSpec;
  /** Free-shape rooms: generate a room map (this seed) instead of using spec.rooms. */
  jigsaw?: boolean;
  blanks: number;
  /** 0 = easiest of the found puzzles, 1 = hardest. */
  q: number;
  seed: number;
}

const targets: Target[] = [
  // 3장 키다리 방: 6×6 with 3×2 rooms
  { id: 't1', spec: { n: 6, tall: true }, blanks: 13, q: 0.2, seed: 3101 },
  { id: 't2', spec: { n: 6, tall: true }, blanks: 16, q: 0.4, seed: 3201 },
  { id: 't3', spec: { n: 6, tall: true }, blanks: 18, q: 0.5, seed: 3301 },
  { id: 't4', spec: { n: 6, tall: true }, blanks: 20, q: 0.6, seed: 3401 },
  { id: 't5', spec: { n: 6, tall: true }, blanks: 21, q: 0.7, seed: 3501 },
  // 4장 구불구불 방: free-shape rooms, 5×5 then 6×6
  { id: 'j1', spec: { n: 5 }, jigsaw: true, blanks: 8, q: 0.1, seed: 4101 },
  { id: 'j2', spec: { n: 5 }, jigsaw: true, blanks: 11, q: 0.3, seed: 4201 },
  { id: 'j3', spec: { n: 5 }, jigsaw: true, blanks: 13, q: 0.5, seed: 4301 },
  { id: 'j4', spec: { n: 6 }, jigsaw: true, blanks: 16, q: 0.4, seed: 4401 },
  { id: 'j5', spec: { n: 6 }, jigsaw: true, blanks: 19, q: 0.6, seed: 4501 },
  // 6장 별빛 축제: diagonals, and the hardest free-shape and tall boards
  { id: 'x1', spec: { n: 4, diag: true }, blanks: 9, q: 0.2, seed: 6101 },
  { id: 'x2', spec: { n: 6, diag: true }, blanks: 20, q: 0.4, seed: 6201 },
  { id: 'x3', spec: { n: 6 }, jigsaw: true, blanks: 23, q: 0.8, seed: 6301 },
  { id: 'x4', spec: { n: 6, tall: true }, blanks: 25, q: 0.9, seed: 6401 },
  { id: 'x5', spec: { n: 6, diag: true }, blanks: 25, q: 1, seed: 6501 },
];

/** Outline length of all rooms: smaller = rounder, friendlier rooms. */
function outline(n: number, rooms: string): number {
  let edges = 0;
  for (let i = 0; i < n * n; i++) {
    if (i % n < n - 1 && rooms[i] !== rooms[i + 1]) edges++;
    if (i + n < n * n && rooms[i] !== rooms[i + n]) edges++;
  }
  return edges;
}

/** A room that is a whole row or column is just a repeat of that row: not "구불구불". */
function hasStraightRoom(rooms: string, n: number): boolean {
  for (let k = 0; k < n; k++) {
    if (new Set(rooms.slice(k * n, k * n + n)).size === 1) return true;
    if (new Set(Array.from({ length: n }, (_, r) => rooms[r * n + k])).size === 1) return true;
  }
  return false;
}

/** A friendly room map: among many random maps that have answers, one of the roundest. */
function pickRooms(n: number, r: () => number): string {
  const maps: { m: string; o: number }[] = [];
  for (let k = 0; k < 4000 && maps.length < 60; k++) {
    const m = randomRooms(n, r);
    if (!m || hasStraightRoom(m, n)) continue;
    if (!randomFull(makeShape({ n, rooms: m }), r, 20000)) continue;
    maps.push({ m, o: outline(n, m) });
  }
  maps.sort((a, b) => a.o - b.o || a.m.localeCompare(b.m));
  return maps[Math.floor(r() * Math.min(6, maps.length))].m;
}

const only = process.argv.slice(2);
for (const t of targets) {
  if (only.length && !only.includes(t.id)) continue;
  const r = rng(t.seed);
  const spec: ShapeSpec = t.jigsaw ? { ...t.spec, rooms: pickRooms(t.spec.n, r) } : t.spec;
  const s = makeShape(spec);
  const found: { p: string; d: number; hard: number }[] = [];
  for (let k = 0; k < 400 && found.length < 30; k++) {
    const full = randomFull(s, r);
    if (!full) continue;
    const g = carve(s, full, t.blanks, r);
    if (!g || countSolutions(s, g) !== 1) continue;
    // a diagonal board must really need the diagonals
    if (spec.diag) {
      const plain = makeShape({ ...spec, diag: false });
      if (countSolutions(plain, g) === 1 && logicSolve(plain, g)) continue;
    }
    const steps = logicSolve(s, g)!.steps;
    found.push({ p: formatGrid(g), d: difficulty(s, g), hard: steps.filter((x) => x.kind !== 'last').length });
  }
  if (!found.length) {
    console.log(`  // ${t.id}: nothing found`);
    continue;
  }
  found.sort((a, b) => a.d - b.d || a.p.localeCompare(b.p));
  const pick = found[Math.min(found.length - 1, Math.floor(t.q * (found.length - 1)))];
  const extra = spec.rooms ? ` rooms: '${spec.rooms}',` : '';
  console.log(`  ${t.id}: puzzle: '${pick.p}',${extra} // ${JSON.stringify(t.spec)} blanks=${t.blanks} difficulty=${pick.d} nonLast=${pick.hard} (of ${found.length})`);
}
