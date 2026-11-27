import { type PointerEvent as ReactPointerEvent, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './stars.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { StarsStage } from './stages';
import {
  type Draw,
  type Pt,
  blockedBy,
  bounds,
  degrees,
  edgesTo,
  emptyDraw,
  hint as nextHint,
  isArrow,
  isKey,
  keyOf,
  minNodeGap,
  onTrack,
  openEdges,
  segDist,
  solve,
  solved,
  starsFor,
  startNodes,
  step,
  stuck,
  undoLine,
} from './model';

const PAD = 0.75;
const TOP = 0.35;
/** The finished picture shines this long before the clear card comes up. */
const SHOW_MS = 1400;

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

/** Tiny deterministic sky dots per stage, sized so they look the same on small and big pictures. */
function skyDots(seed: string, w: number, h: number, x0: number, y0: number) {
  let s = [...seed].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) & 0x7fffffff;
  const rand = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const unit = Math.max(w, h) / 6.5;
  return Array.from({ length: 24 }, (_, i) => ({ x: x0 + rand() * w, y: y0 + rand() * h, r: (0.012 + rand() * 0.02) * unit, delay: (i % 7) * 0.4 }));
}

/** The current drawing, plus the one before the last restart (so 되돌리기 can bring it back). */
interface Play {
  d: Draw;
  prev: Draw | null;
}

const DENY: Record<ReturnType<typeof blockedBy>, string> = {
  arrow: '화살표 쪽으로만 갈 수 있어요',
  lock: '🔒 선은 🔑 선을 먼저 그려야 열려요',
  used: '이미 그린 선이에요',
  none: '선으로 이어진 별로 가요',
};

export default function StarsScreen({ stage, onCleared }: LabScreenProps<StarsStage>) {
  const g = stage;
  const [st, setSt] = useState<Play>(() => ({ d: emptyDraw(), prev: null }));
  // Pointer events can arrive faster than renders, so handlers read the latest drawing from a ref.
  const stRef = useRef(st);
  const setPlay = (p: Play) => {
    stRef.current = p;
    setSt(p);
  };
  const [slips, setSlips] = useState(0);
  const [fails, setFails] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [hintEdge, setHintEdge] = useState(-1);
  const [hintNodes, setHintNodes] = useState<number[]>([]);
  const [shake, setShake] = useState(0);
  const [nudge, setNudge] = useState(0);
  const [pointer, setPointer] = useState<Pt | null>(null);
  const [pad, setPad] = useState(0);
  const [cardUp, setCardUp] = useState(false);
  const [tick, setTick] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const moved = useRef(false);
  const lastPt = useRef<Pt | null>(null);
  /** Finger points since the last star, to tell which of two curved lines it followed. */
  const trail = useRef<Pt[]>([]);
  const cleared = useRef(false);
  /** The drawing state the last line hint was paid for (asking again for the same one is free). */
  const paidHint = useRef('');
  /** Dead ends already counted (walking into the very same one again is not a new slip). */
  const counted = useRef(new Set<string>());
  const { d, prev } = st;
  const done = solved(g, d);
  const isStuck = stuck(g, d);
  const doomed = !!g.warn && d.used.length > 0 && !isStuck && !done && !onTrack(g, d);
  const cur = d.path.length ? d.path[d.path.length - 1] : -1;

  const box = useMemo(() => {
    const b = bounds(g);
    // A little more sky on top for the constellation's name when it is finished.
    return { x: b.minX - PAD, y: b.minY - PAD - TOP, w: b.maxX - b.minX + 2 * PAD, h: b.maxY - b.minY + 2 * PAD + TOP };
  }, [g]);
  const hitR = useMemo(() => Math.min(0.55, minNodeGap(g) * 0.48), [g]);
  const dots = useMemo(() => skyDots(g.id, box.w, box.h, box.x, box.y), [g, box]);
  const starts = useMemo(() => startNodes(g), [g]);
  const deg = useMemo(() => degrees(g), [g]);
  /** The first lesson: a finger walks the first lines of a solution. */
  const demo = useMemo(() => (g.showStart ? solve(g)?.slice(0, 3) ?? [] : []), [g]);
  /** Edge index → bend for double lines (0 for single lines). */
  const bends = useMemo(() => {
    const seen = new Map<string, number>();
    const count = new Map<string, number>();
    const key = ([a, b]: readonly [number, number]) => (a < b ? `${a}-${b}` : `${b}-${a}`);
    g.edges.forEach((e) => count.set(key(e), (count.get(key(e)) ?? 0) + 1));
    return g.edges.map((e) => {
      const k = key(e);
      if ((count.get(k) ?? 1) < 2) return 0;
      const i = seen.get(k) ?? 0;
      seen.set(k, i + 1);
      // Same side in a's→b's frame regardless of how the pair was written.
      return 0.3 * (i % 2 ? -1 : 1) * (e[0] < e[1] ? 1 : -1);
    });
  }, [g]);

  /** Ends and control point of edge i (a straight line has its control point in the middle). */
  const curve = (i: number) => {
    const [a, b] = g.edges[i];
    const [x1, y1] = g.nodes[a];
    const [x2, y2] = g.nodes[b];
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const [nx, ny] = [-(y2 - y1) / len, (x2 - x1) / len];
    const cx = (x1 + x2) / 2 + nx * bends[i] * 2;
    const cy = (y1 + y2) / 2 + ny * bends[i] * 2;
    // The point halfway along a quadratic curve, and its direction there.
    const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2;
    const my = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
    return { x1, y1, x2, y2, cx, cy, mx, my, ux: (x2 - x1) / len, uy: (y2 - y1) / len };
  };

  const fewSlips = useRef(0);
  fewSlips.current = slips;
  useEffect(() => {
    if (!done) return;
    if (!cleared.current) {
      cleared.current = true;
      play('swish');
      buzz(30);
      // Saved now; the picture shines for a moment before the clear card comes up.
      onCleared(starsFor(fewSlips.current), SHOW_MS);
    }
    const t = window.setTimeout(() => setCardUp(true), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [done]);

  // Once the clear card is up, shrink the sky to the space above it so the whole picture stays in view.
  useEffect(() => {
    if (!cardUp) return;
    let raf = 0;
    let tries = 0;
    let ro: ResizeObserver | null = null;
    const measure = () => {
      const card = document.querySelector('.lab2-clear');
      const wrap = wrapRef.current;
      if (!card || !wrap) {
        if (tries++ < 60) raf = requestAnimationFrame(measure);
        return;
      }
      if (!ro && typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(() => measure());
        ro.observe(card);
      }
      const w = wrap.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      const need = Math.max(0, Math.round(w.bottom - c.top + 8));
      // Only when a useful picture is left above the card (not on the tiny Flip cover screen).
      setPad(w.height - need >= 150 ? need : 0);
    };
    raf = requestAnimationFrame(measure);
    const late = window.setTimeout(measure, 400);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(late);
      ro?.disconnect();
    };
  }, [cardUp]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setTick((t) => t + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clearHint = () => {
    setHintEdge(-1);
    setHintNodes([]);
  };

  /** Start a new try at star n (the first touch, a changed mind, or a restart after getting stuck). */
  const startAt = (n: number) => {
    const { d } = stRef.current;
    play('place');
    clearHint();
    setMsg(null);
    setPlay({ d: { path: [n], used: [] }, prev: d.used.length ? d : stRef.current.prev });
  };

  /** Lines drawn: one sound + tick. A line that leads into a new dead end counts one slip. */
  const drew = (...next: Draw[]) => {
    const last = next[next.length - 1];
    const before = stRef.current.d;
    setPlay({ d: last, prev: stRef.current.prev });
    setMsg(null);
    clearHint();
    if (stuck(g, last)) {
      const key = `${last.path[0]}|${last.used.join(',')}`;
      if (!counted.current.has(key)) {
        counted.current.add(key);
        setSlips((s) => s + 1);
        setFails((f) => f + 1);
      }
      play('bump');
      buzz(60);
      return;
    }
    const opened = last.used.some((e, i) => i >= before.used.length && isKey(g, e));
    play(solved(g, last) ? 'pickup' : opened ? 'pop' : 'place');
    buzz(8);
  };

  const deny = (text: string) => {
    play('deny');
    buzz(40);
    setShake((s) => s + 1);
    setMsg(text);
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

  const glowAfter = g.startGlow ? 1 : 2;
  const glowOn = hintNodes.length > 0 || !!g.showStart || fails >= glowAfter;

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
    trail.current = [];
    moved.current = false;
    const { d } = stRef.current;
    const cur = d.path.length ? d.path[d.path.length - 1] : -1;
    if (!d.path.length || (!d.used.length && n !== cur && blockedBy(g, d, n) === 'none' && !edgesTo(g, d, n).length)) {
      // Pick (or move) the start star.
      if (g.start !== undefined && n !== g.start) return deny('🚀 별에서 출발해요');
      startAt(n);
      dragging.current = true;
      return;
    }
    if (stuck(g, d)) {
      // A long drawing is never wiped by one touch: only a glowing start star starts over.
      if (glowOn && starts.includes(n)) {
        startAt(n);
        dragging.current = true;
      } else {
        play('deny');
        setNudge((k) => k + 1);
      }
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
    deny(DENY[blockedBy(g, d, n)]);
  };

  /** Of several lines to `to`, the one whose middle the finger passed closest to. */
  const pickEdge = (d: Draw, to: number): number | undefined => {
    const opts = edgesTo(g, d, to);
    if (opts.length < 2 || !trail.current.length) return opts[0];
    let best = opts[0];
    let bd = Infinity;
    for (const i of opts) {
      const c = curve(i);
      for (const [x, y] of trail.current) {
        const dd = Math.hypot(x - c.mx, y - c.my);
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      }
    }
    return best;
  };

  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragging.current || done) return;
    const p = toSvg(e);
    if (!p) return;
    const from = lastPt.current ?? p;
    lastPt.current = p;
    moved.current = true;
    trail.current.push(p);
    setPointer(p);
    // Every star the finger passed over since the last event, in order.
    const passed = g.nodes
      .map((q, i) => ({ i, t: Math.hypot(q[0] - from[0], q[1] - from[1]), near: segDist(q, from, p) <= hitR * 0.8 }))
      .filter((x) => x.near)
      .sort((a, b) => a.t - b.t);
    let at = stRef.current.d;
    const added: Draw[] = [];
    for (const { i } of passed) {
      if (!at.path.length || stuck(g, at) || solved(g, at)) break;
      if (i === at.path[at.path.length - 1]) continue;
      const next = step(g, at, i, pickEdge(at, i));
      if (next) {
        added.push(next);
        at = next;
        trail.current = [];
      }
    }
    if (added.length) drew(...added);
  };

  const onUp = () => {
    // A drag that ends on a star it could not reach says why.
    const { d } = stRef.current;
    if (dragging.current && moved.current && lastPt.current && !solved(g, d) && !stuck(g, d) && d.path.length) {
      const n = nodeAt(lastPt.current);
      const cur = d.path[d.path.length - 1];
      if (n >= 0 && n !== cur && !edgesTo(g, d, n).length) deny(DENY[blockedBy(g, d, n)]);
    }
    dragging.current = false;
    lastPt.current = null;
    trail.current = [];
    setPointer(null);
  };

  const undo = () => {
    const { d, prev } = stRef.current;
    clearHint();
    setMsg(null);
    play('erase');
    if (d.used.length) setPlay({ d: undoLine(d), prev });
    else if (prev) setPlay({ d: prev, prev: null });
    else setPlay({ d: emptyDraw(), prev: null });
  };

  const reset = () => {
    const { d, prev } = stRef.current;
    clearHint();
    setMsg(null);
    play('erase');
    // Giving up on a drawing that could no longer be finished counts as a try (getting stuck already counted).
    if (d.used.length && !stuck(g, d) && !onTrack(g, d)) {
      setSlips((s) => s + 1);
      setFails((f) => f + 1);
    }
    setPlay({ d: emptyDraw(), prev: d.used.length ? d : prev });
  };

  const showHint = () => {
    const { d } = stRef.current;
    const h = nextHint(g, d);
    play('thanks');
    // Start-star hints are free; a line hint costs one slip, but not when the try already
    // counted as stuck, and not when asking again about the same drawing.
    const key = `${d.path[0] ?? ''}|${d.used.join(',')}`;
    const fresh = !stuck(g, d) && paidHint.current !== key;
    if (h.kind === 'start') {
      // Telling a child mid-drawing that the start star was wrong is a real hint.
      if (fresh && d.used.length > 0) {
        setSlips((s) => s + 1);
        paidHint.current = key;
      }
      if (d.path.length) setPlay({ d: emptyDraw(), prev: d.used.length ? d : stRef.current.prev });
      setHintNodes(h.nodes);
      setHintEdge(-1);
      setMsg(g.start !== undefined ? '🚀 별에서 출발해요' : h.nodes.length === g.nodes.length ? '아무 별에서나 시작해도 돼요' : '반짝이는 별에서 시작해요');
    } else if (h.kind === 'edge') {
      if (fresh) setSlips((s) => s + 1);
      paidHint.current = key;
      if (h.back > 0) {
        const k = d.used.length - h.back;
        setPlay({ d: { path: d.path.slice(0, k + 1), used: d.used.slice(0, k) }, prev: stRef.current.prev });
        setMsg(`선 ${h.back}개를 지웠어요. 빛나는 선으로 가요`);
      } else setMsg('빛나는 선으로 가요');
      setHintEdge(h.edge);
      setHintNodes([]);
    }
  };

  const used = new Set(d.used);
  const lastEdge = d.used.length ? d.used[d.used.length - 1] : -1;
  const glowStarts = !d.used.length || isStuck ? (hintNodes.length ? hintNodes : glowOn ? starts : []) : [];
  const left = g.edges.length - d.used.length;

  let status: string;
  if (done) status = `${stage.icon} ${stage.title} 완성!`;
  else if (msg) status = msg;
  else if (isStuck) status = '앗, 막혔어요!';
  else if (doomed) status = '이 길은 막힐 것 같아요';
  else if (d.path.length && !d.used.length && !openEdges(g, [], cur).length) status = '이 별에서는 출발할 수 없어요. 다른 별을 눌러요';
  else if (!d.path.length) status = fails >= glowAfter && g.start === undefined ? '반짝이는 별에서 시작해 봐요' : (stage.tip ?? (g.start !== undefined ? '🚀 별에서 출발해요' : '시작할 별을 골라요'));
  else status = `남은 선 ${left}개`;

  /** A speech bubble on the board next to the current star, when the child needs to act. */
  const bubble = done ? null : isStuck ? (glowOn ? '막혔어요! 반짝이는 별에서 다시 하거나 ↶ 되돌려요' : '막혔어요! ↶ 되돌리거나 ⟲ 처음부터 해요') : doomed ? '이 길은 막힐 것 같아요. ↶ 되돌려 볼까요?' : null;

  useLayoutEffect(() => {
    const el = bubbleRef.current;
    const svg = svgRef.current;
    const host = boxRef.current;
    if (!el || !svg || !host || cur < 0) return;
    const m = svg.getScreenCTM();
    if (!m) return;
    const hb = host.getBoundingClientRect();
    const p = new DOMPoint(g.nodes[cur][0], g.nodes[cur][1]).matrixTransform(m);
    const x = p.x - hb.left;
    const y = p.y - hb.top;
    const r = 0.45 * m.a;
    const bw = el.offsetWidth;
    const bh = el.offsetHeight;
    const left = Math.max(4, Math.min(hb.width - bw - 4, x - bw / 2));
    const top = y - r - bh - 4 >= 2 ? y - r - bh - 4 : Math.min(hb.height - bh - 2, y + r + 4);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [bubble, cur, tick, pad, nudge]);

  const wrapClass = `stars-wrap${isStuck ? ' stuck' : ''}${doomed ? ' doomed' : ''}`;

  return (
    <div ref={wrapRef} className={wrapClass} style={{ paddingBottom: pad }}>
      <LabLayout
        aspect={box.w / box.h}
        status={<span className={done ? 'stars-status-done' : isStuck || doomed ? 'stars-status-stuck' : ''}>{status}</span>}
        board={
          <div ref={boxRef} className="stars-boardbox">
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
              {dots.map((s, i) => (
                <circle key={i} className="stars-dot" cx={s.x} cy={s.y} r={s.r} style={{ animationDelay: `${s.delay}s` }} />
              ))}
              {done && (
                <text className="stars-picture" x={box.x + box.w / 2} y={box.y + box.h / 2 + TOP / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(box.w, box.h) * 0.62}>
                  {stage.icon}
                </text>
              )}
              <g className="stars-lines">
                {g.edges.map((_, i) => {
                  const c = curve(i);
                  const locked = keyOf(g, i) >= 0 && !used.has(keyOf(g, i));
                  return (
                    <path
                      key={i}
                      d={bends[i] ? `M${c.x1} ${c.y1}Q${c.cx} ${c.cy} ${c.x2} ${c.y2}` : `M${c.x1} ${c.y1}L${c.x2} ${c.y2}`}
                      className={`stars-line${used.has(i) ? ' on' : ''}${i === lastEdge ? ' last' : ''}${i === hintEdge ? ' hint' : ''}${bends[i] ? ' double' : ''}${locked && !used.has(i) ? ' locked' : ''}${isKey(g, i) && !used.has(i) ? ' key' : ''}${doomed && i === lastEdge ? ' doomed' : ''}`}
                      data-edge={i}
                    />
                  );
                })}
              </g>
              <g className="stars-marks" aria-hidden>
                {g.edges.map((_, i) => {
                  const c = curve(i);
                  const marks = [];
                  if (isArrow(g, i)) {
                    const { mx, my, ux, uy } = c;
                    const tip = [mx + ux * 0.16, my + uy * 0.16];
                    const l = [mx - ux * 0.1 - uy * 0.14, my - uy * 0.1 + ux * 0.14];
                    const r = [mx - ux * 0.1 + uy * 0.14, my - uy * 0.1 - ux * 0.14];
                    marks.push(<path key="a" className={`stars-arrow${used.has(i) ? ' on' : ''}`} d={`M${l[0]} ${l[1]}L${tip[0]} ${tip[1]}L${r[0]} ${r[1]}`} data-arrow={i} />);
                  }
                  const locked = keyOf(g, i) >= 0 && !used.has(keyOf(g, i)) && !used.has(i);
                  const key = isKey(g, i) && !used.has(i);
                  if (locked || key)
                    marks.push(
                      <g key="k" className={locked ? 'stars-lock' : 'stars-key'} data-mark={locked ? 'lock' : 'key'}>
                        <circle cx={c.mx} cy={c.my} r={0.21} />
                        <text x={c.mx} y={c.my} textAnchor="middle" dominantBaseline="central" fontSize={0.24}>
                          {locked ? '🔒' : '🔑'}
                        </text>
                      </g>,
                    );
                  return marks;
                })}
              </g>
              {pointer && cur >= 0 && !done && !isStuck && (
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
                      {g.start === i && !done && (
                        <text className="stars-rocket" x={x - 0.36} y={y - 0.3} textAnchor="middle" dominantBaseline="central" fontSize={0.3}>
                          🚀
                        </text>
                      )}
                      {g.showDegrees && !d.used.length && (
                        <g className={`stars-deg${deg[i] % 2 ? ' odd' : ''}`} data-deg={deg[i]}>
                          <circle cx={x + 0.34} cy={y - 0.3} r={0.17} />
                          <text x={x + 0.34} y={y - 0.3} textAnchor="middle" dominantBaseline="central" fontSize={0.22}>
                            {deg[i]}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>
              {demo.length > 1 && !d.path.length && (
                <text className="stars-finger" fontSize={0.5} textAnchor="middle" aria-hidden>
                  👆
                  <animateMotion dur={`${demo.length * 0.9}s`} repeatCount="indefinite" path={`M${demo.map((n) => `${g.nodes[n][0]} ${g.nodes[n][1] + 0.55}`).join('L')}`} />
                </text>
              )}
              {done && (
                <g className="stars-won">
                  <text x={box.x + box.w / 2} y={box.y + 0.6} textAnchor="middle" className="stars-won-text">
                    {stage.icon} {stage.title}
                  </text>
                  <path className="stars-shoot" d={`M${box.x + box.w * 0.15} ${box.y + box.h * 0.2}l${box.w * 0.7} ${box.h * 0.25}`} />
                </g>
              )}
            </svg>
            {bubble && (
              <div ref={bubbleRef} key={nudge} className={`stars-bubble${nudge ? ' nudge' : ''}`} role="status">
                {bubble}
              </div>
            )}
          </div>
        }
        controls={
          <>
            <LabTool icon="↶" label="되돌리기" disabled={(!d.path.length && !prev) || done} onClick={undo} />
            <LabTool icon="⟲" label="처음부터" disabled={!d.path.length || done} onClick={reset} />
            <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
          </>
        }
      />
    </div>
  );
}
