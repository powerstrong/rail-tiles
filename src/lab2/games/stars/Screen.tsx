import { type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './stars.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { StarsStage } from './stages';
import { type Draw, type Pt, bounds, emptyDraw, hint as nextHint, minNodeGap, segDist, solved, starsFor, startNodes, step, stuck } from './model';

const PAD = 0.75;
const TOP = 0.35;

function buzz(ms: number) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // no vibration
  }
}

/** A five-pointed star path centred on (x, y). */
function starPath(x: number, y: number, r: number): string {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = ((-90 + 36 * k) * Math.PI) / 180;
    const rr = k % 2 ? r * 0.48 : r;
    d += `${k ? 'L' : 'M'}${(x + rr * Math.cos(a)).toFixed(3)} ${(y + rr * Math.sin(a)).toFixed(3)}`;
  }
  return d + 'Z';
}

/** Tiny deterministic sky dots per stage. */
function skyDots(seed: string, w: number, h: number, x0: number, y0: number) {
  let s = [...seed].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) & 0x7fffffff;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  return Array.from({ length: 28 }, (_, i) => ({ x: x0 + rand() * w, y: y0 + rand() * h, r: 0.018 + rand() * 0.03, delay: (i % 7) * 0.4 }));
}

export default function StarsScreen({ stage, onCleared }: LabScreenProps<StarsStage>) {
  const g = stage;
  const [history, setHistoryState] = useState<Draw[]>(() => [emptyDraw()]);
  // Pointer events can arrive faster than renders, so moves read the latest history from a ref.
  const histRef = useRef(history);
  const setHistory = (h: Draw[]) => {
    histRef.current = h;
    setHistoryState(h);
  };
  const latest = () => histRef.current[histRef.current.length - 1];
  const [slips, setSlips] = useState(0);
  const [fails, setFails] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [hintEdge, setHintEdge] = useState(-1);
  const [hintNodes, setHintNodes] = useState<number[]>([]);
  const [shake, setShake] = useState(0);
  const [pointer, setPointer] = useState<Pt | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const lastPt = useRef<Pt | null>(null);
  const cleared = useRef(false);
  const d = history[history.length - 1];
  const done = solved(g, d);
  const isStuck = stuck(g, d);
  const cur = d.path.length ? d.path[d.path.length - 1] : -1;

  const box = useMemo(() => {
    const b = bounds(g);
    // A little more sky on top for the constellation's name when it is finished.
    return { x: b.minX - PAD, y: b.minY - PAD - TOP, w: b.maxX - b.minX + 2 * PAD, h: b.maxY - b.minY + 2 * PAD + TOP };
  }, [g]);
  const hitR = useMemo(() => Math.min(0.55, minNodeGap(g) * 0.48), [g]);
  const dots = useMemo(() => skyDots(g.id, box.w, box.h, box.x, box.y), [g, box]);
  const starts = useMemo(() => startNodes(g), [g]);
  /** Edge index → bend for double lines (0 for single lines). */
  const bends = useMemo(() => {
    const seen = new Map<string, number>();
    const count = new Map<string, number>();
    g.edges.forEach(([a, b]) => {
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      count.set(k, (count.get(k) ?? 0) + 1);
    });
    return g.edges.map(([a, b]) => {
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      if ((count.get(k) ?? 1) < 2) return 0;
      const i = seen.get(k) ?? 0;
      seen.set(k, i + 1);
      // Same side in a's→b's frame regardless of how the pair was written.
      const sign = (i % 2 ? -1 : 1) * (a < b ? 1 : -1);
      return 0.3 * sign;
    });
  }, [g]);

  useEffect(() => {
    if (done && !cleared.current) {
      cleared.current = true;
      play('swish');
      buzz(30);
      onCleared(starsFor(slips));
    }
  }, [done]);

  useEffect(() => {
    if (isStuck) {
      setFails((f) => f + 1);
      setSlips((s) => s + 1);
      play('bump');
      buzz(60);
    }
  }, [isStuck]);

  const clearHint = () => {
    setHintEdge(-1);
    setHintNodes([]);
  };

  const push = (...next: Draw[]) => setHistory([...histRef.current, ...next]);

  /** Start a new try at star n (the first touch, a changed mind, or after getting stuck). */
  const startAt = (n: number) => {
    play('place');
    clearHint();
    setMsg(null);
    push({ path: [n], used: [] });
  };

  /** Lines drawn: one sound + tick, and the hint and message go away. */
  const drew = (...next: Draw[]) => {
    push(...next);
    play(solved(g, next[next.length - 1]) ? 'pickup' : 'place');
    buzz(8);
    setMsg(null);
    clearHint();
  };

  const toSvg = (e: { clientX: number; clientY: number }): Pt | null => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x, p.y];
  };

  const nodeAt = (p: Pt, r = hitR): number => {
    let best = -1;
    let bd = r;
    g.nodes.forEach((q, i) => {
      const dd = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (dd <= bd) {
        bd = dd;
        best = i;
      }
    });
    return best;
  };

  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (done) return;
    const p = toSvg(e);
    if (!p) return;
    const n = nodeAt(p);
    if (n < 0) return;
    e.preventDefault();
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // synthetic events have no capture
    }
    lastPt.current = p;
    const d = latest();
    const cur = d.path.length ? d.path[d.path.length - 1] : -1;
    if (!d.path.length || stuck(g, d)) {
      startAt(n);
      dragging.current = true;
      return;
    }
    if (n === cur) {
      dragging.current = true;
      setPointer(p);
      return;
    }
    const next = step(g, d, n);
    if (next) {
      drew(next);
      dragging.current = true;
      return;
    }
    if (!d.used.length) {
      // Only a start star picked so far: move it.
      setHistory([...histRef.current.slice(0, -1), { path: [n], used: [] }]);
      play('place');
      dragging.current = true;
      return;
    }
    play('deny');
    buzz(40);
    setShake((s) => s + 1);
    setMsg('반짝이는 별에서 이어 그려요');
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging.current || done) return;
    const p = toSvg(e);
    if (!p) return;
    const from = lastPt.current ?? p;
    lastPt.current = p;
    setPointer(p);
    // Every star the finger passed over since the last event, in order.
    const passed = g.nodes
      .map((q, i) => ({ i, t: Math.hypot(q[0] - from[0], q[1] - from[1]), near: segDist(q, from, p) <= hitR * 0.8 }))
      .filter((x) => x.near)
      .sort((a, b) => a.t - b.t);
    let at = latest();
    const added: Draw[] = [];
    for (const { i } of passed) {
      if (!at.path.length || stuck(g, at) || solved(g, at)) break;
      if (i === at.path[at.path.length - 1]) continue;
      const next = step(g, at, i);
      if (next) {
        added.push(next);
        at = next;
      }
    }
    if (added.length) drew(...added);
  };

  const onUp = () => {
    dragging.current = false;
    lastPt.current = null;
    setPointer(null);
  };

  const undo = () => {
    clearHint();
    setMsg(null);
    play('erase');
    if (histRef.current.length > 1) setHistory(histRef.current.slice(0, -1));
  };

  const reset = () => {
    clearHint();
    setMsg(null);
    play('erase');
    // Giving up on a drawing counts as a try (getting stuck already counted it).
    if (d.used.length && !isStuck) {
      setSlips((s) => s + 1);
      setFails((f) => f + 1);
    }
    setHistory([emptyDraw()]);
  };

  const showHint = () => {
    const h = nextHint(g, d);
    play('thanks');
    setSlips((s) => s + 1);
    if (h.kind === 'start') {
      if (d.path.length) push(emptyDraw());
      setHintNodes(h.nodes);
      setHintEdge(-1);
      setMsg(h.nodes.length === g.nodes.length ? '아무 별에서나 시작해도 돼요' : '반짝이는 별에서 시작해요');
    } else if (h.kind === 'edge') {
      if (h.back > 0) {
        const k = d.used.length - h.back;
        push({ path: d.path.slice(0, k + 1), used: d.used.slice(0, k) });
        setMsg(`선 ${h.back}개를 지웠어요. 빛나는 선으로 가요`);
      } else setMsg('빛나는 선으로 가요');
      setHintEdge(h.edge);
      setHintNodes([]);
    }
  };

  const used = new Set(d.used);
  const lastEdge = d.used.length ? d.used[d.used.length - 1] : -1;
  const glowStarts = !d.used.length || isStuck ? (hintNodes.length ? hintNodes : stage.startGlow && (fails > 0 || stage.showStart) ? starts : []) : [];
  const left = g.edges.length - d.used.length;

  let status: string;
  if (done) status = `${stage.icon} ${stage.title} 완성!`;
  else if (msg) status = msg;
  else if (isStuck) status = stage.startGlow ? '앗, 막혔어요! 반짝이는 별에서 다시 해 봐요' : '앗, 막혔어요! 별을 눌러 다시 시작해요';
  else if (!d.path.length) status = fails > 0 && stage.startGlow ? '반짝이는 별에서 시작해 봐요' : (stage.tip ?? '시작할 별을 골라요');
  else status = `남은 선 ${left}개`;

  const edgePath = (i: number) => {
    const [a, b] = g.edges[i];
    const [x1, y1] = g.nodes[a];
    const [x2, y2] = g.nodes[b];
    const bend = bends[i];
    if (!bend) return `M${x1} ${y1}L${x2} ${y2}`;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len];
    const cx = (x1 + x2) / 2 + nx * bend * 2;
    const cy = (y1 + y2) / 2 + ny * bend * 2;
    return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`;
  };

  return (
    <LabLayout
      aspect={box.w / box.h}
      status={<span className={done ? 'stars-status-done' : isStuck ? 'stars-status-stuck' : ''}>{status}</span>}
      board={
        <svg
          ref={svgRef}
          className={`stars-board${done ? ' clear' : ''}${isStuck ? ' stuck' : ''}${shake % 2 ? ' shake-a' : shake ? ' shake-b' : ''}`}
          viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
          role="group"
          aria-label={`${stage.title} 별자리 판, 남은 선 ${left}개`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <defs>
            <linearGradient id="stars-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d2259" />
              <stop offset="1" stopColor="#3b2f78" />
            </linearGradient>
          </defs>
          <rect className="stars-sky" x={box.x} y={box.y} width={box.w} height={box.h} rx={0.45} fill="url(#stars-sky)" />
          {dots.map((s, i) => (
            <circle key={i} className="stars-dot" cx={s.x} cy={s.y} r={s.r} style={{ animationDelay: `${s.delay}s` }} />
          ))}
          <g className="stars-lines">
            {g.edges.map((_, i) => (
              <path
                key={i}
                d={edgePath(i)}
                className={`stars-line${used.has(i) ? ' on' : ''}${i === lastEdge ? ' last' : ''}${i === hintEdge ? ' hint' : ''}${bends[i] ? ' double' : ''}`}
                data-edge={i}
              />
            ))}
          </g>
          {pointer && cur >= 0 && !done && (
            <line className="stars-band" x1={g.nodes[cur][0]} y1={g.nodes[cur][1]} x2={pointer[0]} y2={pointer[1]} />
          )}
          <g className="stars-nodes">
            {g.nodes.map(([x, y], i) => {
              const isCur = i === cur && !done;
              const glow = glowStarts.includes(i) || (hintEdge >= 0 && g.edges[hintEdge].includes(i) && i !== cur);
              return (
                <g key={i} className={`stars-node${isCur ? ' cur' : ''}${glow ? ' glow' : ''}${d.path.includes(i) ? ' visited' : ''}`} data-i={i}>
                  <circle className="stars-hit" cx={x} cy={y} r={hitR} />
                  {(isCur || glow) && <circle className="stars-ring" cx={x} cy={y} r={0.34} />}
                  <path className="stars-star" d={starPath(x, y, isCur ? 0.3 : 0.24)} style={{ animationDelay: `${(i % 5) * 0.08}s` }} />
                </g>
              );
            })}
          </g>
          {done && (
            <g className="stars-won">
              <text x={box.x + box.w / 2} y={box.y + 0.6} textAnchor="middle" className="stars-won-text">
                {stage.icon} {stage.title}
              </text>
              <path className="stars-shoot" d={`M${box.x + box.w * 0.15} ${box.y + box.h * 0.2}l${box.w * 0.7} ${box.h * 0.25}`} />
            </g>
          )}
        </svg>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={!d.path.length || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
        </>
      }
    />
  );
}
