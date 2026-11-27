/**
 * Generates the 6x6 lots for 꼬마 주차장 chapters 2-3 (pasted into src/lab2/games/parking/index.ts; titles are hand-written).
 * Random lots with a fixed seed; for each, the whole family of reachable states is searched
 * and the start farthest from the exit is kept. Then one lot per target par is picked.
 *   npx vite-node scripts/lab2-parking-gen.ts
 */
import { writeFileSync } from 'node:fs';
import { component, hardestIn, type Lot, type Pos, solve, toRows, parseLot } from '../src/lab2/games/parking/model';

let seed = 20261128;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const pick = (n: number) => Math.floor(rnd() * n);

function randomLot(cars: number, trucks: number, cones: number): { lot: Lot; pos: Pos } | null {
  const W = 6;
  const g: string[] = Array(36).fill('.');
  const put = (id: string, h: boolean, len: number, x: number, y: number) => {
    const cells = Array.from({ length: len }, (_, k) => (h ? y * W + x + k : (y + k) * W + x));
    if ((h ? x + len : y + len) > W || cells.some((i) => g[i] !== '.')) return false;
    // Nothing horizontal besides the red car in its row: it could never be passed.
    if (h && y === 2 && id !== 'R') return false;
    for (const i of cells) g[i] = id;
    return true;
  };
  put('R', true, 2, pick(3), 2);
  const letters = 'ABCDEFGHIJKLMNOPQ';
  let n = 0;
  for (let tries = 0; n < cars + trucks && tries < 200; tries++) {
    const len = n < trucks ? 3 : 2;
    const h = rnd() < 0.5;
    if (put(letters[n], h, len, pick(6), pick(6))) n++;
  }
  if (n < cars + trucks) return null;
  for (let c = 0, tries = 0; c < cones && tries < 50; tries++) {
    const i = pick(36);
    if (g[i] === '.' && Math.floor(i / W) !== 2) {
      g[i] = 'x';
      c++;
    }
  }
  const rows = Array.from({ length: 6 }, (_, y) => g.slice(y * 6, y * 6 + 6).join(''));
  const { lot, start } = parseLot(rows);
  return { lot, pos: start };
}

interface Found { rows: string[]; par: number; moved: number; cars: number }
const best = new Map<string, Found>();

function search(label: string, pars: number[], cars: [number, number], trucks: [number, number], cones: number, tries: number) {
  for (let t = 0; t < tries; t++) {
    const nc = cars[0] + pick(cars[1] - cars[0] + 1);
    const nt = trucks[0] + pick(trucks[1] - trucks[0] + 1);
    const r = randomLot(nc - nt, nt, cones);
    if (!r) continue;
    const states = component(r.lot, r.pos, 12_000);
    if (!states) continue;
    const { pos, dist } = hardestIn(r.lot, states);
    if (!pars.includes(dist)) continue;
    const path = solve(r.lot, pos)!;
    const moved = new Set(path.map((m) => m.car)).size;
    const k = `${label}:${dist}`;
    const prev = best.get(k);
    const cand: Found = { rows: toRows(r.lot, pos), par: dist, moved, cars: r.lot.cars.length };
    // Prefer lots where most cars matter, then fewer idle cars.
    const score = (f: Found) => f.moved * 10 - (f.cars - f.moved) * 4;
    if (!prev || score(cand) > score(prev)) best.set(k, cand);
  }
}

search('c2', [4, 5, 6, 7, 8], [4, 7], [0, 1], 0, Number(process.env.N2 ?? 3000));
search('c3', [10, 12, 14, 16, 18], [8, 12], [1, 3], 0, Number(process.env.N3 ?? 6000));
search('c3cone', [13, 15], [7, 10], [1, 2], 2, Number(process.env.N3 ?? 6000));

// Writes the picks as JSON (OUT=path to choose where).
const out: Record<string, Found> = {};
for (const [k, v] of [...best.entries()].sort()) {
  out[k] = v;
  console.log(k, 'moved', v.moved, '/', v.cars, '\n  ' + v.rows.join('\n  '));
}
writeFileSync(process.env.OUT ?? 'parking-gen.json', JSON.stringify(out, null, 1));
