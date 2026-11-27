/**
 * Generates the 섬 다리 놓기 lab stages (1-5 and chapters 2, 3; taller than wide to suit phones) and prints them as TS rows to paste
 * into src/lab2/games/bridges/stages.ts. Fixed seeds, so the output is always the same.
 *   npx vite-node scripts/lab2-bridges-gen.ts
 * Every puzzle printed has one answer and is solved by the logic rules alone (no guessing).
 */
import { countSolutions, logicSolve, parse } from '../src/lab2/games/bridges/model';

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

/**
 * Islands grown in straight lines from earlier ones (never side by side), then a random spanning tree of straight links that do
 * not cross (Kruskal over the possible links), a few extra links, 1 or 2 bridges each.
 */
export function make(w: number, h: number, target: number, rand: () => number, doubleRate: number): string[] | null {
  const cells = new Set<number>([Math.floor(rand() * h) * w + Math.floor(rand() * w)]);
  let guard = 0;
  while (cells.size < target && guard++ < 2000) {
    const list = [...cells];
    const from = list[Math.floor(rand() * list.length)];
    const [dr, dc] = [[0, 1], [1, 0], [0, -1], [-1, 0]][Math.floor(rand() * 4)];
    const len = 2 + Math.floor(rand() * (Math.max(w, h) - 2));
    const r = Math.floor(from / w) + dr * len;
    const c = (from % w) + dc * len;
    if (r < 0 || c < 0 || r >= h || c >= w) continue;
    const k = r * w + c;
    if (cells.has(k) || [k - w, k + w].some((x) => cells.has(x)) || (c > 0 && cells.has(k - 1)) || (c < w - 1 && cells.has(k + 1))) continue;
    cells.add(k);
  }
  if (cells.size < target) return null;
  const p = parse(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => (cells.has(r * w + c) ? '1' : '.')).join('')));
  const order = p.edges.map((e) => e.id).sort(() => rand() - 0.5);
  const parent = p.islands.map((i) => i.id);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const on = p.edges.map(() => 0);
  const blocked = (e: number) => p.crosses[e].some((x) => on[x] > 0);
  for (const e of order) {
    const A = find(p.edges[e].a);
    const B = find(p.edges[e].b);
    if (A === B || blocked(e)) continue;
    parent[A] = B;
    on[e] = rand() < doubleRate ? 2 : 1;
  }
  if (new Set(p.islands.map((i) => find(i.id))).size > 1) return null;
  for (const e of order) if (!on[e] && !blocked(e) && rand() < 0.3) on[e] = rand() < doubleRate ? 2 : 1;
  const deg = p.islands.map((i) => p.byIsland[i.id].reduce((s, e) => s + on[e], 0));
  return Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => (cells.has(r * w + c) ? String(deg[p.at[r * w + c]]) : '.')).join(''));
}

function find(w: number, h: number, target: number, seed: number, doubleRate = 0.35): string[] {
  const rand = rng(seed);
  for (let k = 0; k < 100000; k++) {
    const rows = make(w, h, target, rand, doubleRate);
    if (!rows) continue;
    const p = parse(rows);
    // the outer rows and columns must hold an island (no wasted water at the edges)
    if (/^\.+$/.test(rows[0]) || /^\.+$/.test(rows[h - 1])) continue;
    if (rows.every((r) => r[0] === '.') || rows.every((r) => r[w - 1] === '.')) continue;
    if (!logicSolve(p) || countSolutions(p) !== 1) continue;
    return rows;
  }
  throw new Error(`no puzzle ${w}x${h} ${target}`);
}

if (process.env.GEN !== "0") main();
function main() {
const specs: [string, number, number, number, number][] = [
  ['2-1', 5, 6, 6, 21],
  ['2-2', 5, 7, 7, 22],
  ['2-3', 6, 7, 9, 23],
  ['2-4', 6, 8, 10, 24],
  ['2-5', 6, 8, 11, 25],
  ['3-1', 7, 8, 12, 31],
  ['3-2', 7, 9, 13, 32],
  ['3-3', 7, 9, 15, 33],
  ['3-4', 7, 10, 17, 34],
  ['3-5', 7, 10, 19, 35],
];
for (const [name, w, h, n, seed] of specs) {
  const rows = find(w, h, n, seed);
  console.log(`  // ${name}: ${w}x${h}, ${n} islands`);
  console.log(`  [${rows.map((r) => `'${r}'`).join(', ')}],`);
}
}
