import { type PointerEvent as RPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './bridges.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { BridgesStage } from './stages';
import { type Counts, type Hint, type Puzzle, cycle, degree, edgeBetween, empty, hintFor, logicSolve, parse, solved, starsFor } from './model';

const R = 0.4; // island radius in cells

type Drag = { from: number; id: number; x0: number; y0: number; edge: number; moved: boolean };
type Tap = { edge: number; id: number };

/** Distance from point to segment, in cells. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export default function BridgesScreen({ stage, onCleared }: LabScreenProps<BridgesStage>) {
  const p: Puzzle = useMemo(() => parse(stage.rows), [stage.rows]);
  const answer = useMemo(() => logicSolve(p) ?? empty(p), [p]);
  const [history, setHistory] = useState<Counts[]>(() => [empty(p)]);
  const [sel, setSel] = useState(-1);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [flash, setFlash] = useState<{ edge: number; kind: 'block' } | null>(null);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hints, setHints] = useState(0);
  const [msg, setMsg] = useState('');
  const [won, setWon] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const tapRef = useRef<Tap | null>(null);
  const timer = useRef<number>();
  const counts = history[history.length - 1];
  const done = useMemo(() => solved(p, counts), [p, counts]);
  const actions = history.length - 1;
  // Turn a tall puzzle sideways when the board space is wide (unfolded Fold, landscape, Flip
  // cover) so the cells come out bigger. The puzzle itself never changes, only how it is drawn.
  const [turned, setTurned] = useState(false);
  useLayoutEffect(() => {
    const box = svgRef.current?.closest('.lab2-board');
    if (!box || p.w === p.h) return;
    const fit = () => {
      const { width: W, height: H } = box.getBoundingClientRect();
      if (!W || !H) return;
      const flat = Math.min(W / p.w, H / p.h);
      const side = Math.min(W / p.h, H / p.w);
      // tiny boards are already big enough; turning them only makes giant islands
      setTurned(flat < 72 && side > flat * 1.08);
    };
    fit();
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    ro?.observe(box);
    return () => ro?.disconnect();
  }, [p]);
  const DW = turned ? p.h : p.w;
  const DH = turned ? p.w : p.h;

  useEffect(() => {
    if (!done) return;
    setWon(true);
    setSel(-1);
    setHint(null);
    play('arrive');
    const t = window.setTimeout(() => onCleared(starsFor(p, actions, hints)), 900);
    return () => clearTimeout(t);
  }, [done]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const say = (text: string) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setMsg('');
      setFlash(null);
    }, 1800);
  };

  const act = (e: number) => {
    if (done) return;
    const next = cycle(p, counts, e);
    if (!next) {
      play('deny');
      setFlash({ edge: p.crosses[e].find((x) => counts[x] > 0) ?? -1, kind: 'block' });
      say('다리끼리 엇갈릴 수 없어요');
      return;
    }
    const ed = p.edges[e];
    const filled = [ed.a, ed.b].some((i) => degree(p, next, i) === p.islands[i].n && degree(p, counts, i) !== p.islands[i].n);
    const over = [ed.a, ed.b].some((i) => degree(p, next, i) > p.islands[i].n);
    play(next[e] === 0 ? 'erase' : over ? 'bump' : filled ? 'pop' : 'place');
    if (over) say('숫자보다 다리가 많아요');
    else if (msg) setMsg('');
    setHint(null);
    setHistory((h) => [...h, next]);
  };

  const pt = (ev: { clientX: number; clientY: number }) => {
    const b = svgRef.current!.getBoundingClientRect();
    const x = ((ev.clientX - b.left) / b.width) * DW;
    const y = ((ev.clientY - b.top) / b.height) * DH;
    return turned ? { x: y, y: x } : { x, y }; // back to puzzle columns / rows
  };
  const islandAt = (x: number, y: number) =>
    p.islands.find((i) => Math.hypot(x - (i.c + 0.5), y - (i.r + 0.5)) < 0.5)?.id ?? -1;
  const edgeAt = (x: number, y: number) => {
    let best = -1;
    let bestD = 0.42;
    for (const e of p.edges) {
      const A = p.islands[e.a];
      const B = p.islands[e.b];
      const d = segDist(x, y, A.c + 0.5, A.r + 0.5, B.c + 0.5, B.r + 0.5) - (counts[e.id] > 0 ? 0.08 : 0);
      if (d < bestD) {
        bestD = d;
        best = e.id;
      }
    }
    return best;
  };
  /** The neighbour edge from island `i` in the drag direction. */
  const edgeToward = (i: number, dx: number, dy: number) => {
    const isl = p.islands[i];
    const horiz = Math.abs(dx) >= Math.abs(dy);
    return (
      p.byIsland[i].find((e) => {
        const o = p.islands[p.edges[e].a === i ? p.edges[e].b : p.edges[e].a];
        return horiz ? o.r === isl.r && Math.sign(o.c - isl.c) === Math.sign(dx) : o.c === isl.c && Math.sign(o.r - isl.r) === Math.sign(dy);
      }) ?? -1
    );
  };

  const tapIsland = (i: number) => {
    if (done) return;
    if (sel >= 0 && sel !== i) {
      const e = edgeBetween(p, sel, i);
      if (e >= 0) {
        setSel(-1);
        act(e);
        return;
      }
    }
    if (sel === i) {
      setSel(-1);
      return;
    }
    play('pickup');
    setSel(i);
  };

  const onDown = (ev: RPointerEvent<SVGSVGElement>) => {
    if (done) return;
    const { x, y } = pt(ev);
    const i = islandAt(x, y);
    if (i >= 0) {
      ev.preventDefault();
      svgRef.current?.setPointerCapture?.(ev.pointerId);
      setDrag({ from: i, id: ev.pointerId, x0: x, y0: y, edge: -1, moved: false });
      return;
    }
    tapRef.current = { edge: edgeAt(x, y), id: ev.pointerId };
  };
  const onMove = (ev: RPointerEvent<SVGSVGElement>) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const { x, y } = pt(ev);
    const dx = x - drag.x0;
    const dy = y - drag.y0;
    if (Math.hypot(dx, dy) < 0.35) {
      if (drag.edge >= 0) setDrag({ ...drag, edge: -1 });
      return;
    }
    const e = edgeToward(drag.from, dx, dy);
    if (e !== drag.edge || !drag.moved) setDrag({ ...drag, edge: e, moved: true });
  };
  const onUp = (ev: RPointerEvent<SVGSVGElement>) => {
    if (drag && ev.pointerId === drag.id) {
      const d = drag;
      setDrag(null);
      if (!d.moved) tapIsland(d.from);
      else if (d.edge >= 0) {
        setSel(-1);
        act(d.edge);
      }
      return;
    }
    const t = tapRef.current;
    tapRef.current = null;
    if (t && t.id === ev.pointerId) {
      setSel(-1);
      if (t.edge >= 0) act(t.edge);
    }
  };

  const undo = () => {
    setHint(null);
    setSel(-1);
    play('erase');
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  };
  const reset = () => {
    setHint(null);
    setSel(-1);
    play('erase');
    setHistory([empty(p)]);
  };
  const showHint = () => {
    const h = hintFor(p, answer, counts);
    if (h.kind === 'none') return;
    play('swish');
    setSel(-1);
    setHints((n) => n + 1);
    setHint(h);
    setMsg(h.kind === 'wrong' ? '이 다리는 빼 봐요 (다리를 눌러요)' : h.to === 2 ? '여기에 다리를 하나 더!' : '여기에 다리를 놓아 봐요');
    clearTimeout(timer.current);
  };

  const full = p.islands.filter((i) => degree(p, counts, i.id) === i.n).length;
  const status = won
    ? '섬이 모두 이어졌어요!'
    : msg || (actions === 0 && stage.tip) || `다 찬 섬 ${full} / ${p.islands.length}`;

  // drawing coordinates (swapped when the board is turned)
  const cx = (i: number) => (turned ? p.islands[i].r : p.islands[i].c) + 0.5;
  const cy = (i: number) => (turned ? p.islands[i].c : p.islands[i].r) + 0.5;
  const hintEdge = hint && hint.kind !== 'none' ? hint.edge : -1;
  const previewEdge = drag?.edge ?? -1;
  const hiIslands = new Set<number>();
  if (hint?.kind === 'add') [p.edges[hint.edge].a, p.edges[hint.edge].b].forEach((i) => hiIslands.add(i));
  if (previewEdge >= 0) [p.edges[previewEdge].a, p.edges[previewEdge].b].forEach((i) => hiIslands.add(i));

  const bridge = (e: number, n: number, cls: string) => {
    const ed = { ...p.edges[e], horiz: p.edges[e].horiz !== turned };
    const ax = cx(ed.a) + (ed.horiz ? R * 0.8 : 0);
    const ay = cy(ed.a) + (ed.horiz ? 0 : R * 0.8);
    const bx = cx(ed.b) - (ed.horiz ? R * 0.8 : 0);
    const by = cy(ed.b) - (ed.horiz ? 0 : R * 0.8);
    const offs = n === 2 ? [-0.11, 0.11] : [0];
    return (
      <g key={`${cls}${e}`} className={cls} style={{ ['--i' as string]: e }}>
        {offs.map((o) => {
          const ox = ed.horiz ? 0 : o;
          const oy = ed.horiz ? o : 0;
          return (
            <g key={o}>
              <line className="bridges-rail" x1={ax + ox} y1={ay + oy} x2={bx + ox} y2={by + oy} />
              <line className="bridges-plank" x1={ax + ox} y1={ay + oy} x2={bx + ox} y2={by + oy} />
            </g>
          );
        })}
      </g>
    );
  };

  // a few deterministic wave marks on empty sea cells
  const waves = useMemo(() => {
    const out: [number, number][] = [];
    for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) if (p.at[r * p.w + c] < 0 && (r * 7 + c * 3) % 5 === 1) out.push(turned ? [c, r] : [r, c]);
    return out;
  }, [p, turned]);

  return (
    <LabLayout
      aspect={DW / DH}
      status={status}
      board={
        <svg
          ref={svgRef}
          className={`bridges-svg${won ? ' won' : ''}`}
          viewBox={`0 0 ${DW} ${DH}`}
          role="group"
          aria-label="섬 다리 놓기 판"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            setDrag(null);
            tapRef.current = null;
          }}
        >
          <rect className="bridges-sea" x={0.02} y={0.02} width={DW - 0.04} height={DH - 0.04} rx={0.35} />
          {waves.map(([r, c]) => (
            <path key={`w${r}-${c}`} className="bridges-wave" d={`M${c + 0.28} ${r + 0.55} q0.11 -0.12 0.22 0 t0.22 0`} />
          ))}
          {p.edges.map((e) => (counts[e.id] > 0 ? bridge(e.id, counts[e.id], `bridges-bridge${flash?.edge === e.id ? ' blocked' : ''}${hint?.kind === 'wrong' && hintEdge === e.id ? ' wrong' : ''}`) : null))}
          {hint?.kind === 'add' && bridge(hint.edge, hint.to, 'bridges-ghost hint')}
          {previewEdge >= 0 && bridge(previewEdge, counts[previewEdge] === 2 ? 0 : counts[previewEdge] + 1, `bridges-ghost${counts[previewEdge] === 2 ? ' remove' : ''}`)}
          {drag && drag.moved && previewEdge < 0 && <circle className="bridges-nowhere" cx={cx(drag.from)} cy={cy(drag.from)} r={R + 0.06} />}
          {p.islands.map((isl) => {
            const d = degree(p, counts, isl.id);
            const state = d === isl.n ? ' full' : d > isl.n ? ' over' : '';
            return (
              <g
                key={isl.id}
                className={`bridges-island${state}${sel === isl.id ? ' sel' : ''}${hiIslands.has(isl.id) ? ' glow' : ''}`}
                style={{ ['--i' as string]: isl.id }}
                transform={`translate(${cx(isl.id)} ${cy(isl.id)})`}
                role="button"
                tabIndex={0}
                aria-label={`섬 ${isl.n}, ${isl.r + 1}줄 ${isl.c + 1}칸, 다리 ${d}개`}
                aria-pressed={sel === isl.id}
                data-island={isl.id}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault();
                    tapIsland(isl.id);
                  }
                }}
              >
                <g className="bridges-pop">
                  <circle className="bridges-ring" r={R + 0.07} />
                  <circle className="bridges-sand" r={R} />
                  <path className="bridges-grass" d={`M${-R * 0.62} ${-R * 0.42} q${R * 0.62} ${-R * 0.75} ${R * 1.24} 0 q${-R * 0.62} ${R * 0.3} ${-R * 1.24} 0z`} />
                  <text className="bridges-num" y={0.04} textAnchor="middle" dominantBaseline="middle">
                    {isl.n}
                  </text>
                </g>
              </g>
            );
          })}
          {won && p.islands.map((isl) => (
            <text key={`s${isl.id}`} className="bridges-spark" style={{ ['--i' as string]: isl.id }} x={cx(isl.id) + 0.35} y={cy(isl.id) - 0.3} textAnchor="middle">
              ✦
            </text>
          ))}
        </svg>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={history.length < 2 || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
        </>
      }
    />
  );
}
