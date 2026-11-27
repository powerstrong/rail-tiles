/**
 * Generates the lots for 꼬마 주차장 chapters 2-5 (pasted into src/lab2/games/parking/index.ts;
 * titles are hand-written). Chapter 1 is hand-made and chapter 6 keeps the first release's hard lots.
 *
 * Random lots with a fixed seed; for each, the whole family of reachable states is searched
 * and a start at each wanted distance from the exit is tried. Picks prefer lots where most
 * cars matter, the red car moves at most twice and the lot looks full enough for its chapter.
 *   npx vite-node scripts/lab2-parking-gen.ts          (OUT=path for the JSON, N=effort multiplier)
 */
import { writeFileSync } from 'node:fs';
import { component, type Lot, type Pos, apply, isOut, moves, parseLot, solve, toRows } from '../src/lab2/games/parking/model';

let seed = 20261128;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const pick = (n: number) => Math.floor(rnd() * n);

interface Spec {
  label: string;
  w: number;
  h: number;
  /** Target pars, one stage each (repeats allowed). */
  pars: number[];
  /** Cars besides the red one: [min, max]. */
  cars: [number, number];
  trucks: [number, number];
  buses: number;
  cones: [number, number];
  maxRed: number;
  tries: number;
  /** Cones must be in the way: without them the lot is solved in fewer moves. */
  conesMatter?: boolean;
}

function randomLot(s: Spec, nCars: number, nTrucks: number, nCones: number): { lot: Lot; pos: Pos } | null {
  const { w: W, h: H } = s;
  const redRow = 2;
  const g: string[] = Array(W * H).fill('.');
  const put = (id: string, horiz: boolean, len: number, x: number, y: number) => {
    const cells = Array.from({ length: len }, (_, k) => (horiz ? y * W + x + k : (y + k) * W + x));
    if (horiz ? x + len > W : y + len > H) return false;
    if (cells.some((i) => g[i] !== '.')) return false;
    // Nothing horizontal besides the red car in its row: it could never be passed.
    if (horiz && y === redRow && id !== 'R') return false;
    for (const i of cells) g[i] = id;
    return true;
  };
  put('R', true, 2, pick(W - 3), redRow);
  const letters = 'ABCDEFGHIJKLMNOPQ';
  let n = 0;
  // Buses (4 long) only fit sideways away from the red row.
  for (let tries = 0; n < s.buses && tries < 100; tries++) if (put(letters[n], true, 4, pick(W), pick(H))) n++;
  if (n < s.buses) return null;
  const total = s.buses + nCars;
  for (let tries = 0; n < total && tries < 300; tries++) {
    const len = n < s.buses + nTrucks ? 3 : 2;
    if (put(letters[n], rnd() < 0.5, len, pick(W), pick(H))) n++;
  }
  if (n < total) return null;
  for (let c = 0, tries = 0; c < nCones && tries < 80; tries++) {
    const i = pick(W * H);
    if (g[i] === '.' && Math.floor(i / W) !== redRow) {
      g[i] = 'x';
      c++;
    }
  }
  const rows = Array.from({ length: H }, (_, y) => g.slice(y * W, y * W + W).join(''));
  const { lot, start } = parseLot(rows);
  return { lot, pos: start };
}

const key = (pos: Pos) => pos.join(',');

/** Distance to the exit for every state of a family (BFS backwards from all solved states). */
function distances(lot: Lot, states: Pos[]): Map<string, number> {
  const dist = new Map<string, number>();
  let frontier = states.filter((p) => isOut(lot, p));
  for (const p of frontier) dist.set(key(p), 0);
  for (let d = 1; frontier.length; d++) {
    const next: Pos[] = [];
    for (const p of frontier) {
      for (const m of moves(lot, p)) {
        const np = apply(p, m);
        const k = key(np);
        if (dist.has(k)) continue;
        dist.set(k, d);
        next.push(np);
      }
    }
    frontier = next;
  }
  return dist;
}

interface Found { rows: string[]; par: number; moved: number; cars: number; red: number; cones: number; score: number }

function search(s: Spec): Found[] {
  const want = [...new Set(s.pars)];
  const pool = new Map<number, Found[]>(want.map((p) => [p, []]));
  for (let t = 0; t < s.tries; t++) {
    const nc = s.cars[0] + pick(s.cars[1] - s.cars[0] + 1);
    const nt = s.trucks[0] + pick(s.trucks[1] - s.trucks[0] + 1);
    const ncone = s.cones[0] + pick(s.cones[1] - s.cones[0] + 1);
    const r = randomLot(s, nc, Math.min(nt, nc), ncone);
    if (!r) continue;
    const states = component(r.lot, r.pos, 15_000);
    if (!states) continue;
    const dist = distances(r.lot, states);
    let far = 0;
    for (const d of dist.values()) far = Math.max(far, d);
    if (far < Math.min(...want)) continue;
    for (const par of want) {
      // The red car starts on the left half so the whole road is in play.
      const at = states.filter((p) => dist.get(key(p)) === par && p[0] <= r.lot.w - 4);
      if (!at.length) continue;
      const pos = at[pick(at.length)];
      const path = solve(r.lot, pos)!;
      if (path.length !== par) continue;
      const red = path.filter((m) => m.car === 0).length;
      if (red > s.maxRed) continue;
      if (s.conesMatter && solve({ ...r.lot, cones: [] }, pos)!.length >= par) continue;
      const moved = new Set(path.map((m) => m.car)).size;
      const cars = r.lot.cars.length;
      // Most cars matter, few idle ones, the red car moves little.
      const score = moved * 10 - (cars - moved) * 3 - red * 4 + rnd();
      const rows = toRows(r.lot, pos);
      const list = pool.get(par)!;
      if (list.some((f) => f.rows.join() === rows.join())) continue;
      list.push({ rows, par, moved, cars, red, cones: r.lot.cones.length, score });
      list.sort((a, b) => b.score - a.score);
      list.length = Math.min(list.length, 4);
    }
  }
  const used = new Map<number, number>();
  return s.pars.map((par) => {
    const i = used.get(par) ?? 0;
    used.set(par, i + 1);
    const f = pool.get(par)![i];
    if (!f) throw new Error(`${s.label}: nothing found for par ${par}`);
    return f;
  });
}

const N = Number(process.env.N ?? 1);
const specs: Spec[] = [
  { label: 'c2 작은 주차장 5x5', w: 5, h: 5, pars: [4, 4, 5, 5, 6], cars: [4, 6], trucks: [0, 1], buses: 0, cones: [0, 0], maxRed: 2, tries: 1500 * N },
  { label: 'c3 고깔 조심 6x6', w: 6, h: 6, pars: [5, 6, 6, 7, 7], cars: [6, 8], trucks: [0, 1], buses: 0, cones: [1, 3], maxRed: 2, tries: 3000 * N, conesMatter: true },
  { label: 'c4 버스 6x6', w: 6, h: 6, pars: [7, 7, 8, 8, 9], cars: [6, 8], trucks: [0, 1], buses: 1, cones: [0, 1], maxRed: 2, tries: 2500 * N },
  { label: 'c5 꽉 찬 6x6', w: 6, h: 6, pars: [8, 9, 9, 10, 10], cars: [8, 10], trucks: [1, 2], buses: 0, cones: [0, 1], maxRed: 2, tries: 3000 * N },
  // One extra hard lot for the last chapter (the other four are the first release's).
  { label: 'c6 마지막 6x6', w: 6, h: 6, pars: [15], cars: [9, 11], trucks: [1, 3], buses: 0, cones: [0, 0], maxRed: 4, tries: 6000 * N },
];

const only = process.env.ONLY;
const out: Record<string, Found[]> = {};
for (const s of specs) {
  if (only && !s.label.startsWith(only)) continue;
  const t0 = Date.now();
  const found = search(s);
  out[s.label] = found;
  console.log(`\n== ${s.label} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  for (const f of found) console.log(`par ${f.par} cars ${f.cars} moved ${f.moved} red ${f.red} cones ${f.cones}\n  [${f.rows.map((r) => `'${r}'`).join(', ')}]`);
}
writeFileSync(process.env.OUT ?? 'parking-gen.json', JSON.stringify(out, null, 1));
