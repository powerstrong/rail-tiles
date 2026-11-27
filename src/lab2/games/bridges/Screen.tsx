import { type PointerEvent as RPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './bridges.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { BridgesStage, BridgesTheme } from './stages';
import {
  type Counts, type Hint, type Puzzle, addBridge, degree, edgeBetween, empty, hintFor, hintKey, hintLive, hintText,
  isFull, isOver, left, logicSolve, parse, removeBridge, solved, splitGroups, starsFor, tour,
} from './model';

const R = 0.4; // island radius in cells

type Drag = { from: number; id: number; x0: number; y0: number; edge: number; moved: boolean };
type Tap = { edge: number; id: number };

/** A few small sea friends per chapter (drawn on sea no bridge can pass over). */
const DECOR: Record<BridgesTheme, string[]> = {
  lagoon: ['🐟', '🐚'],
  village: ['⛵', '🦆'],
  rock: ['🦀', '🐚'],
  sunset: ['⛵', '🐬'],
  deep: ['🐳', '🐠'],
  night: ['⭐', '🌙'],
};

/** Distance from point to segment, in cells. */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function BridgesScreen({ stage, onCleared }: LabScreenProps<BridgesStage>) {
  const p: Puzzle = useMemo(() => parse(stage.rows), [stage.rows]);
  const answer = useMemo(() => logicSolve(p) ?? empty(p), [p]);
  const [history, setHistory] = useState<Counts[]>(() => [empty(p)]);
  const [sel, setSel] = useState(-1);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [flash, setFlash] = useState(-1);
  const [hint, setHint] = useState<Hint | null>(null);
  const [hints, setHints] = useState(0);
  const seenHints = useRef(new Set<string>());
  const [msg, setMsg] = useState('');
  const [won, setWon] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const tapRef = useRef<Tap | null>(null);
  const timer = useRef<number>();
  const counts = history[history.length - 1];
  const done = useMemo(() => solved(p, counts), [p, counts]);
  const actions = history.length - 1;
  const split = useMemo(() => (done ? null : splitGroups(p, counts)), [p, counts, done]);
  // a hint stays until the board does what it asked
  const liveHint = hint && hintLive(hint, counts) ? hint : null;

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
    setMsg('');
    play('arrive');
    const t = window.setTimeout(() => onCleared(starsFor(hints)), 900);
    return () => clearTimeout(t);
  }, [done]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Once the clear card is up, shrink the finished board so the whole gold picture stays
  // visible above the card (it is pinned to the bottom of the screen).
  const [fitScale, setFitScale] = useState(1);
  useEffect(() => {
    if (!won) return;
    let tries = 0;
    const id = window.setInterval(() => {
      const card = document.querySelector('.lab2-clear');
      const fitBox = svgRef.current?.parentElement;
      if (++tries > 40) clearInterval(id);
      if (!card || !fitBox) return;
      const c = card.getBoundingClientRect();
      const b = fitBox.getBoundingClientRect();
      // only when they share columns (the side layout may leave the board clear of the card)
      if (c.left >= b.right || c.right <= b.left) return clearInterval(id);
      const room = c.top - 8 - b.top;
      // a tiny screen (Flip cover) is mostly card anyway: keep the board as it is there
      if (room < b.height && room / b.height >= 0.45) setFitScale(room / b.height);
      if (tries > 6) clearInterval(id); // the card has finished sliding in
    }, 80);
    return () => clearInterval(id);
  }, [won]);

  const say = (text: string) => {
    setMsg(text);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setMsg('');
      setFlash(-1);
    }, 2000);
  };

  const commit = (next: Counts) => {
    if (msg) setMsg('');
    setHistory((h) => [...h, next]);
  };

  /** Drag or island-to-island tap: one more bridge. */
  const build = (e: number) => {
    if (done) return;
    const r = addBridge(p, counts, e);
    if ('blocked' in r) {
      play('deny');
      setFlash(r.blocked);
      say('다리끼리 엇갈릴 수 없어요');
      return;
    }
    if ('max' in r) {
      play('deny');
      setFlash(e);
      say('다리는 두 개까지예요');
      return;
    }
    const next = r.counts;
    const ed = p.edges[e];
    const over = [ed.a, ed.b].some((i) => isOver(p, next, i));
    const filled = [ed.a, ed.b].some((i) => isFull(p, next, i) && !isFull(p, counts, i));
    play(over ? 'bump' : filled ? 'pop' : 'place');
    commit(next);
    if (over) say('너무 많아요! 다리를 눌러 빼요');
  };

  /** Tap on a built bridge: one bridge less. */
  const unbuild = (e: number) => {
    if (done) return;
    const next = removeBridge(counts, e);
    if (!next) return;
    play('erase');
    commit(next);
  };

  const pt = (ev: { clientX: number; clientY: number }) => {
    const b = svgRef.current!.getBoundingClientRect();
    const x = ((ev.clientX - b.left) / b.width) * DW;
    const y = ((ev.clientY - b.top) / b.height) * DH;
    return turned ? { x: y, y: x } : { x, y }; // back to puzzle columns / rows
  };
  const islandAt = (x: number, y: number) =>
    p.islands.find((i) => Math.hypot(x - (i.c + 0.5), y - (i.r + 0.5)) < 0.5)?.id ?? -1;
  /** A built bridge under the finger (open sea never builds anything). */
  const bridgeAt = (x: number, y: number) => {
    let best = -1;
    let bestD = 0.42;
    for (const e of p.edges) {
      if (counts[e.id] === 0) continue;
      const A = p.islands[e.a];
      const B = p.islands[e.b];
      const d = segDist(x, y, A.c + 0.5, A.r + 0.5, B.c + 0.5, B.r + 0.5);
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
        build(e);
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
    tapRef.current = { edge: bridgeAt(x, y), id: ev.pointerId };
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
        build(d.edge);
      }
      return;
    }
    const t = tapRef.current;
    tapRef.current = null;
    if (t && t.id === ev.pointerId) {
      setSel(-1);
      if (t.edge >= 0) unbuild(t.edge);
    }
  };

  const undo = () => {
    setSel(-1);
    setMsg('');
    play('erase');
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  };
  const reset = () => {
    setHint(null);
    setSel(-1);
    setMsg('');
    play('erase');
    setHistory([empty(p)]);
  };
  const showHint = () => {
    const h = hintFor(p, answer, counts);
    if (h.kind === 'none') return;
    play('swish');
    setSel(-1);
    setMsg('');
    clearTimeout(timer.current);
    // the same advice again is free: only a new hint counts
    const key = hintKey(h);
    if (!seenHints.current.has(key)) {
      seenHints.current.add(key);
      setHints((n) => n + 1);
    }
    setHint({ ...h });
  };

  const full = p.islands.filter((i) => isFull(p, counts, i.id)).length;
  const status = won
    ? '섬이 모두 이어졌어요!'
    : msg ||
      (liveHint && `💡 ${hintText(liveHint, counts[liveHint.kind === 'none' ? 0 : liveHint.edge])}`) ||
      (split && '섬이 나뉘었어요! 하나로 이어요') ||
      (actions < 2 && stage.tip) ||
      `다 찬 섬 ${full} / ${p.islands.length}`;

  // drawing coordinates (swapped when the board is turned)
  const cx = (i: number) => (turned ? p.islands[i].r : p.islands[i].c) + 0.5;
  const cy = (i: number) => (turned ? p.islands[i].c : p.islands[i].r) + 0.5;
  const cellXY = (k: number) => {
    const r = Math.floor(k / p.w);
    const c = k % p.w;
    return turned ? [r, c] : [c, r];
  };
  const hintEdge = liveHint && liveHint.kind !== 'none' ? liveHint.edge : -1;
  const previewEdge = drag?.edge ?? -1;
  const hiIslands = new Set<number>();
  if (liveHint?.kind === 'add') [p.edges[liveHint.edge].a, p.edges[liveHint.edge].b].forEach((i) => hiIslands.add(i));
  if (previewEdge >= 0) [p.edges[previewEdge].a, p.edges[previewEdge].b].forEach((i) => hiIslands.add(i));
  // when split, the smaller groups blink so she sees which islands are cut off
  const apart = new Set(split ? split.slice(1).flat() : []);

  const bridge = (e: number, n: number, cls: string) => {
    const ed = { ...p.edges[e], horiz: p.edges[e].horiz !== turned };
    const ax = cx(ed.a) + (ed.horiz ? R * 0.8 : 0);
    const ay = cy(ed.a) + (ed.horiz ? 0 : R * 0.8);
    const bx = cx(ed.b) - (ed.horiz ? R * 0.8 : 0);
    const by = cy(ed.b) - (ed.horiz ? 0 : R * 0.8);
    const offs = n === 2 ? [-0.13, 0.13] : [0];
    return (
      <g key={`${cls}${e}`} className={cls} data-edge={e} data-count={n}>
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

  // deterministic wave marks and a couple of sea friends on sea no bridge can cross
  const sea = useMemo(() => {
    const lane = new Set(p.edges.flatMap((e) => e.cells));
    const waves: number[] = [];
    const free: number[] = [];
    for (let r = 0; r < p.h; r++)
      for (let c = 0; c < p.w; c++) {
        const k = r * p.w + c;
        if (p.at[k] !== -1) continue;
        if (!lane.has(k)) free.push(k);
        else if ((r * 7 + c * 3) % 5 === 1) waves.push(k);
      }
    const decor = free.filter((_, i) => i % 3 === 1).slice(0, 2);
    return { waves: [...waves, ...free.filter((k) => !decor.includes(k) && k % 4 === 1)], decor };
  }, [p]);

  const trainPath = useMemo(() => {
    if (!won || reducedMotion()) return '';
    const t = tour(p, counts);
    return t.map((i, k) => `${k ? 'L' : 'M'}${cx(i)} ${cy(i)}`).join(' ');
  }, [won, turned]);
  const trainDur = Math.min(8, Math.max(2, (trainPath.split('L').length - 1) * 0.32));

  return (
    <LabLayout
      aspect={DW / DH}
      status={status}
      board={
        <svg
          ref={svgRef}
          className={`bridges-svg bridges-theme-${stage.theme}${won ? ' won' : ''}${split ? ' split' : ''}`}
          style={fitScale < 1 ? { transform: `scale(${fitScale})`, transformOrigin: '50% 0' } : undefined}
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
          {sea.waves.map((k) => {
            const [x, y] = cellXY(k);
            return <path key={`w${k}`} className="bridges-wave" d={`M${x + 0.28} ${y + 0.55} q0.11 -0.12 0.22 0 t0.22 0`} />;
          })}
          {sea.decor.map((k, i) => {
            const [x, y] = cellXY(k);
            return (
              <text key={`d${k}`} className="bridges-decor" x={x + 0.5} y={y + 0.56} textAnchor="middle" dominantBaseline="middle">
                {DECOR[stage.theme][i % 2]}
              </text>
            );
          })}
          {p.rocks.map((k) => {
            const [x, y] = cellXY(k);
            return (
              <g key={`r${k}`} className="bridges-rock" transform={`translate(${x + 0.5} ${y + 0.5})`} data-rock={k}>
                <path className="bridges-rock-body" d="M-0.34 0.22 L-0.28 -0.12 L-0.08 -0.3 L0.16 -0.26 L0.33 -0.04 L0.34 0.22 Z" />
                <path className="bridges-rock-hi" d="M-0.2 -0.08 L-0.06 -0.2 L0.1 -0.17" />
              </g>
            );
          })}
          {p.edges.map((e) =>
            counts[e.id] > 0
              ? bridge(e.id, counts[e.id], `bridges-bridge${flash === e.id ? ' blocked' : ''}${liveHint?.kind === 'wrong' && hintEdge === e.id ? ' wrong' : ''}`)
              : null,
          )}
          {liveHint?.kind === 'add' && bridge(liveHint.edge, liveHint.to, 'bridges-ghost hint')}
          {previewEdge >= 0 && bridge(previewEdge, counts[previewEdge] === 2 ? 2 : counts[previewEdge] + 1, `bridges-ghost${counts[previewEdge] === 2 ? ' full' : ''}`)}
          {drag && drag.moved && previewEdge < 0 && <circle className="bridges-nowhere" cx={cx(drag.from)} cy={cy(drag.from)} r={R + 0.06} />}
          {p.islands.map((isl) => {
            const d = degree(p, counts, isl.id);
            const state = isOver(p, counts, isl.id) ? ' over' : isFull(p, counts, isl.id) ? ' full' : '';
            const need = left(p, counts, isl.id);
            return (
              <g
                key={isl.id}
                className={`bridges-island${state}${isl.q ? ' q' : ''}${sel === isl.id ? ' sel' : ''}${hiIslands.has(isl.id) ? ' glow' : ''}${apart.has(isl.id) ? ' apart' : ''}`}
                style={{ ['--i' as string]: isl.id }}
                transform={`translate(${cx(isl.id)} ${cy(isl.id)})`}
                role="button"
                tabIndex={0}
                aria-label={`섬 ${isl.q ? '물음표' : isl.n}, ${isl.r + 1}줄 ${isl.c + 1}칸, 다리 ${d}개`}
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
                  <text className="bridges-num" y={need > 0 ? -0.01 : 0.04} textAnchor="middle" dominantBaseline="middle">
                    {isl.q ? '?' : isl.n}
                  </text>
                  {need > 0 && !won && (
                    <g className="bridges-left" aria-hidden>
                      {Array.from({ length: need }, (_, k) => {
                        const a = Math.PI * (0.5 + (k - (need - 1) / 2) * Math.min(0.2, 0.85 / Math.max(1, need - 1)));
                        return <circle key={k} cx={Math.cos(a) * 0.29} cy={Math.sin(a) * 0.29} r={0.042} />;
                      })}
                    </g>
                  )}
                </g>
              </g>
            );
          })}
          {won && p.islands.map((isl) => (
            <text key={`s${isl.id}`} className="bridges-spark" style={{ ['--i' as string]: isl.id }} x={cx(isl.id) + 0.35} y={cy(isl.id) - 0.3} textAnchor="middle">
              ✦
            </text>
          ))}
          {trainPath && (
            <g className="bridges-train" aria-hidden>
              <text textAnchor="middle" dominantBaseline="central">🚃</text>
              <animateMotion path={trainPath} dur={`${trainDur}s`} fill="freeze" begin="0.3s" />
            </g>
          )}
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
