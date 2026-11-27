/**
 * Generates the 섬 다리 놓기 lab stages for chapters 2 to 6 and prints them as TS rows to paste
 * into src/lab2/games/bridges/stages.ts. Fixed seeds, so the output is always the same.
 *   npx vite-node scripts/lab2-bridges-gen.ts
 * Every puzzle printed has one answer and is solved by the logic rules alone (no guessing).
 * Boards are at most 7 wide and 12 tall so a cell stays 44px or more on every target phone.
 *
 * Twists: '#' rocks stop a line (each rock must actually block a line between two islands),
 * '?' islands have no number (they only need one bridge or more).
 */
import { countSolutions, deduce, difficulty, logicSolve, parse } from '../src/lab2/games/bridges/model';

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

const grid = (w: number, h: number, f: (k: number) => string) =>
  Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => f(r * w + c)).join(''));

/** Lines between two islands that a rock at `k` would cut (only sea between them). */
function linesThrough(w: number, h: number, cells: Set<number>, rocks: Set<number>, k: number) {
  let n = 0;
  for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
    const end = (s: number) => {
      let r = Math.floor(k / w) + dr * s;
      let c = (k % w) + dc * s;
      while (r >= 0 && c >= 0 && r < h && c < w) {
        const x = r * w + c;
        if (rocks.has(x)) return false;
        if (cells.has(x)) return true;
        r += dr * s;
        c += dc * s;
      }
      return false;
    };
    if (end(1) && end(-1)) n++;
  }
  return n;
}

/**
 * Islands grown in straight lines from earlier ones (never side by side), optional rocks on
 * lines between islands, then a random spanning tree of straight links that do not cross
 * (Kruskal over the possible links), a few extra links, 1 or 2 bridges each.
 */
export function make(w: number, h: number, target: number, rand: () => number, doubleRate: number, rockCount = 0): string[] | null {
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
  const rocks = new Set<number>();
  guard = 0;
  while (rocks.size < rockCount && guard++ < 400) {
    const k = Math.floor(rand() * w * h);
    if (cells.has(k) || rocks.has(k)) continue;
    // not next to another rock, and it must cut a line between two islands
    if ([k - w, k + w, k % w ? k - 1 : -1, k % w < w - 1 ? k + 1 : -1].some((x) => rocks.has(x))) continue;
    if (linesThrough(w, h, cells, rocks, k) === 0) continue;
    rocks.add(k);
  }
  if (rocks.size < rockCount) return null;
  const p = parse(grid(w, h, (k) => (cells.has(k) ? '1' : rocks.has(k) ? '#' : '.')));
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
  return grid(w, h, (k) => (cells.has(k) ? String(deg[p.at[k]]) : rocks.has(k) ? '#' : '.'));
}

const good = (rows: string[]) => {
  const p = parse(rows);
  return !!logicSolve(p) && countSolutions(p) === 1;
};

/** Hides `q` island numbers (as '?'), keeping one answer and logic-only solving. */
function hide(rows: string[], q: number, rand: () => number): string[] | null {
  let cur = rows.slice();
  const spots: [number, number][] = [];
  cur.forEach((row, r) => [...row].forEach((ch, c) => /[1-8]/.test(ch) && spots.push([r, c])));
  spots.sort(() => rand() - 0.5);
  let hidden = 0;
  for (const [r, c] of spots) {
    if (hidden >= q) break;
    const next = cur.slice();
    next[r] = next[r].slice(0, c) + '?' + next[r].slice(c + 1);
    if (good(next)) {
      cur = next;
      hidden++;
    }
  }
  return hidden >= q ? cur : null;
}

interface Spec {
  w: number;
  h: number;
  n: number;
  seed: number;
  rocks?: number;
  q?: number;
  /** Wanted logic passes that need the harder rules (min). */
  hard?: number;
  doubleRate?: number;
}

/** Finds a few puzzles for a spec and keeps the one with the most harder-rule passes (up to the wish). */
function find(s: Spec): string[] {
  const rand = rng(s.seed);
  let best: string[] | null = null;
  let bestHard = -1;
  let tries = 0;
  for (let k = 0; k < 200000 && tries < 30; k++) {
    let rows = make(s.w, s.h, s.n, rand, s.doubleRate ?? 0.35, s.rocks ?? 0);
    if (!rows) continue;
    // the outer rows and columns must hold an island (no wasted water at the edges)
    if (!/[1-8]/.test(rows[0]) || !/[1-8]/.test(rows[s.h - 1])) continue;
    if (rows.every((r) => !/[1-8]/.test(r[0])) || rows.every((r) => !/[1-8]/.test(r[s.w - 1]))) continue;
    if (!good(rows)) continue;
    if (s.q) {
      const h2 = hide(rows, s.q, rand);
      if (!h2) continue;
      rows = h2;
    }
    tries++;
    const hard = deduce(parse(rows)).hard;
    if (hard > bestHard) {
      best = rows;
      bestHard = hard;
    }
    if (bestHard >= (s.hard ?? 0)) break;
  }
  if (!best) throw new Error(`no puzzle ${JSON.stringify(s)}`);
  return best;
}

if (process.env.GEN !== '0') main();
function main() {
  const specs: [string, Spec][] = [
    // 2장 섬마을: plain boards
    ['2-3', { w: 5, h: 7, n: 7, seed: 203, hard: 1 }],
    ['2-4', { w: 6, h: 8, n: 9, seed: 204, hard: 1 }],
    ['2-5', { w: 6, h: 8, n: 11, seed: 205, hard: 2 }],
    // 3장 바위 바다: rocks
    ['3-2', { w: 5, h: 7, n: 7, seed: 302, rocks: 2 }],
    ['3-3', { w: 6, h: 8, n: 9, seed: 303, rocks: 2, hard: 1 }],
    ['3-4', { w: 6, h: 9, n: 11, seed: 304, rocks: 3, hard: 1 }],
    ['3-5', { w: 7, h: 9, n: 13, seed: 305, rocks: 3, hard: 2 }],
    // 4장 물음표 섬: '?' islands
    ['4-2', { w: 5, h: 7, n: 7, seed: 402, q: 1 }],
    ['4-3', { w: 6, h: 8, n: 9, seed: 403, q: 2, hard: 1 }],
    ['4-4', { w: 6, h: 9, n: 11, seed: 404, q: 2, hard: 1 }],
    ['4-5', { w: 7, h: 9, n: 13, seed: 405, q: 3, hard: 2 }],
    // 5장 큰 바다: big plain boards
    ['5-1', { w: 7, h: 9, n: 13, seed: 501, hard: 1 }],
    ['5-2', { w: 7, h: 10, n: 15, seed: 502, hard: 2 }],
    ['5-3', { w: 7, h: 10, n: 16, seed: 503, hard: 2 }],
    ['5-4', { w: 7, h: 11, n: 17, seed: 504, hard: 3 }],
    ['5-5', { w: 7, h: 11, n: 18, seed: 505, hard: 3 }],
    // 6장 섬나라 완성: tall boards with everything
    ['6-1', { w: 7, h: 11, n: 17, seed: 601, rocks: 2, hard: 2 }],
    ['6-2', { w: 7, h: 11, n: 18, seed: 602, q: 2, hard: 2 }],
    ['6-3', { w: 7, h: 12, n: 19, seed: 603, rocks: 2, q: 2, hard: 2 }],
    ['6-4', { w: 7, h: 12, n: 20, seed: 604, rocks: 3, q: 2, hard: 3 }],
    ['6-5', { w: 7, h: 12, n: 22, seed: 605, rocks: 3, q: 3, hard: 3 }],
  ];
  const only = process.env.ONLY;
  for (const [name, s] of specs) {
    if (only && !name.startsWith(only)) continue;
    const rows = find(s);
    const p = parse(rows);
    console.log(`  // ${name}: ${s.w}x${s.h}, ${p.islands.length} islands, rocks ${p.rocks.length}, hard ${deduce(p).hard}, difficulty ${difficulty(p)}`);
    console.log(`  [${rows.map((r) => `'${r}'`).join(', ')}],`);
  }
}

/**
 * TEACH=1: small hand-sized boards for the teaching stages (printed with their answers to
 * choose from): a 1–1 trap, a 2=2 trap, a first rock and a first '?' island.
 */
export function teach() {
  const rand = rng(7);
  const seen = new Set<string>();
  const out: Record<string, string[][]> = { ones: [], twos: [], rock: [], q: [] };
  for (let k = 0; k < 300000; k++) {
    const w = 3 + Math.floor(rand() * 3);
    const h = 4 + Math.floor(rand() * 2);
    const kind = ['ones', 'twos', 'rock', 'q'][k % 4];
    let rows = make(w, h, kind === 'rock' || kind === 'q' ? 5 : 4 + Math.floor(rand() * 2), rand, 0.4, kind === 'rock' ? 1 : 0);
    if (!rows || seen.has(rows.join('/'))) continue;
    seen.add(rows.join('/'));
    if (!good(rows)) continue;
    if (kind === 'q') {
      const h2 = hide(rows, 1, rand);
      if (!h2) continue;
      rows = h2;
    }
    const p = parse(rows);
    const ans = logicSolve(p)!;
    const hard = deduce(p).hard;
    const pair = (n: number, v: number) => p.edges.some((e) => p.islands[e.a].n === n && p.islands[e.b].n === n && !p.islands[e.a].q && !p.islands[e.b].q && ans[e.id] === v);
    if (kind === 'ones' && hard >= 1 && pair(1, 0)) out.ones.push(rows);
    if (kind === 'twos' && hard >= 1 && pair(2, 1)) out.twos.push(rows);
    if (kind === 'rock' && hard === 0) out.rock.push(rows);
    if (kind === 'q' && hard === 0) out.q.push(rows);
  }
  for (const [k, list] of Object.entries(out)) {
    console.log(k, list.length);
    for (const rows of list.slice(0, 8)) console.log('  ' + JSON.stringify(rows));
  }
}
if (process.env.TEACH) teach();
