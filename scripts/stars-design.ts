/**
 * 한붓 별자리 stage design helper.
 *   vite-node scripts/stars-design.ts            report every stage (lines, start stars, trap rate, spacing)
 *   vite-node scripts/stars-design.ts arrows <id> [k]   suggest k one-way lines for a stage's picture
 *   vite-node scripts/stars-design.ts locks <id> [k]    suggest k key/lock pairs
 * A 4th argument (0-100) asks for options near that trap rate instead of the highest.
 * Suggestions keep the picture one-stroke drawable, prefer few start stars and a higher trap rate.
 */
import { type Graph, crossings, minClearance, minNodeGap, oddNodes, solve, startNodes, trapRate } from '../src/lab2/games/stars/model';
import { stages } from '../src/lab2/games/stars/stages';

const [mode, id, kArg, targetArg] = process.argv.slice(2);
const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4);

function report() {
  stages.forEach((s, i) => {
    const twist = [s.arrows?.length ? `→${s.arrows.length}` : '', s.locks?.length ? `🔒${s.locks.length}` : '', s.start !== undefined ? '🚀' : ''].join('');
    console.log(
      `${String(i + 1).padStart(2)} ${s.id.padEnd(4)} ${s.title.padEnd(8)} ${s.chapter.padEnd(8)} lines ${String(s.edges.length).padStart(2)} odd ${oddNodes(s).length} starts ${startNodes(s).length}/${s.nodes.length}` +
        ` trap ${pct(trapRate(s))} gap ${minNodeGap(s).toFixed(2)} clr ${minClearance(s).toFixed(2)} x${crossings(s)} ${twist} ${solve(s) ? '' : 'UNSOLVABLE'}`,
    );
  });
}

function* subsets(n: number, k: number, from = 0): Generator<number[]> {
  if (k === 0) return yield [];
  for (let i = from; i <= n - k; i++) for (const rest of subsets(n, k - 1, i + 1)) yield [i, ...rest];
}

function suggest(kind: 'arrows' | 'locks') {
  const base = stages.find((s) => s.id === id);
  if (!base) throw new Error(`no stage ${id}`);
  const k = Number(kArg ?? 2);
  const plain: Graph = { nodes: base.nodes, edges: base.edges, start: base.start };
  const out: { g: Graph; trap: number; starts: number; label: string }[] = [];
  const E = base.edges.length;
  const tryG = (g: Graph, label: string) => {
    if (!solve(g)) return;
    out.push({ g, trap: trapRate(g, 200), starts: startNodes(g).length, label });
  };
  if (kind === 'arrows') {
    for (const set of subsets(E, k)) {
      for (let flip = 0; flip < 1 << k; flip++) {
        const edges = base.edges.map((e, i) => {
          const j = set.indexOf(i);
          return j >= 0 && (flip >> j) & 1 ? ([e[1], e[0]] as const) : e;
        });
        tryG({ nodes: base.nodes, edges, arrows: set, start: base.start }, `arrows ${set.map((i) => `${edges[i][0]}→${edges[i][1]}`).join(' ')}`);
      }
      if (out.length > 4000) break;
    }
  } else {
    const pairs: [number, number][] = [];
    for (let a = 0; a < E; a++) for (let b = 0; b < E; b++) if (a !== b) pairs.push([a, b]);
    const pick = (n: number, from: number, acc: [number, number][]) => {
      if (out.length > 4000) return;
      if (acc.length === n) return tryG({ ...plain, arrows: base.arrows, locks: acc }, `locks ${acc.map(([a, b]) => `key ${a}(${base.edges[a]}) lock ${b}(${base.edges[b]})`).join(', ')}`);
      for (let i = from; i < pairs.length; i++) {
        const used = acc.flat();
        if (used.includes(pairs[i][0]) || used.includes(pairs[i][1])) continue;
        pick(n, i + 1, [...acc, pairs[i]]);
      }
    };
    pick(k, 0, []);
  }
  const plainTrap = trapRate(plain, 200);
  console.log(`${base.title}: plain trap ${pct(plainTrap)}, starts ${startNodes(plain).length}; ${out.length} solvable options`);
  const target = targetArg === undefined ? undefined : Number(targetArg) / 100;
  if (target === undefined) out.sort((a, b) => b.trap - a.trap || a.starts - b.starts);
  else out.sort((a, b) => Math.abs(a.trap - target) - Math.abs(b.trap - target) || a.starts - b.starts);
  for (const o of out.slice(0, 25)) console.log(`  trap ${pct(o.trap)} starts ${o.starts}  ${o.label}`);
}

if (mode === 'arrows' || mode === 'locks') suggest(mode);
else report();
