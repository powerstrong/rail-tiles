import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './parking.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps, LabStars } from '../../types';
import type { ParkingStage } from './index';
import { type Car, type Move, type Pos, apply, finalStars, hint as findHint, isOut, parseLot, range, roadClear, starsFor } from './model';

/** Curb width around the lot, in cells. */
const F = 0.42;
const COLORS = ['#4f8fe8', '#f2a93b', '#5cbf72', '#a77be0', '#33b6c2', '#f07fb0', '#8d9bb3', '#e2bd2f', '#69c99a', '#c98a5a', '#6f7fe0', '#ef8c5a', '#4cb0e8', '#b4c94a', '#d77ad0', '#7aa7b8', '#e86a6a'];
const RED = '#e5484d';
const BUS = '#f5b82e';

interface Drag {
  car: number;
  /** The pointer that started this drag (-1 = keyboard). Other fingers are ignored. */
  pointer: number;
  /** Pointer start along the car's axis, px. */
  start: number;
  base: number;
  lo: number;
  hi: number;
  off: number;
  moved: boolean;
  bumped: boolean;
}

/** The hint comes in two steps: 1 = which car (glows), 2 = where to (dashed outline). */
interface Hint {
  move: Move;
  step: 1 | 2;
}

const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not allowed here */
  }
};

export default function ParkingScreen({ stage, onCleared }: LabScreenProps<ParkingStage>) {
  const { lot, start } = useMemo(() => parseLot(stage.rows), [stage]);
  const [history, setHistory] = useState<Pos[]>(() => [start]);
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [hint, setHint] = useState<Hint | null>(null);
  /** Any hint on this try caps the stars at 2 (처음부터 starts a fresh try). */
  const [hintUsed, setHintUsed] = useState(false);
  const [wiggle, setWiggle] = useState<{ car: number; n: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [touched, setTouched] = useState(false);
  /** Extra rows above the lot for the scoreboard, used only on tall screens (cells). */
  const [band, setBand] = useState(0);
  const lotRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pos = history[history.length - 1];
  const moves = history.length - 1;
  const done = isOut(lot, pos);
  const W = lot.w + 2 * F;
  const H = lot.h + 2 * F;
  const cap: LabStars = hintUsed ? 2 : 3;
  const clear = !done && roadClear(lot, pos);
  /** The best stars still possible (finishing takes at least one more move). */
  const best = Math.min(starsFor(done ? moves : moves + 1, stage.par), cap) as LabStars;

  useEffect(() => {
    if (!done) return;
    play('depart');
    buzz(30);
    setLeaving(false);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t1 = window.setTimeout(() => setLeaving(true), reduce ? 0 : 60);
    const t2 = window.setTimeout(() => onCleared(finalStars(moves, stage.par, hintUsed)), reduce ? 150 : 900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [done]);

  // A happy honk when the red car's road opens up.
  useEffect(() => {
    if (clear) play('thanks');
  }, [clear]);

  // On tall phones the lot leaves room above it: use it for a big scoreboard.
  useLayoutEffect(() => {
    const area = wrapRef.current?.parentElement?.parentElement;
    if (!area || typeof ResizeObserver === 'undefined') return;
    const fit = () => {
      const { width, height } = area.getBoundingClientRect();
      if (!width) return;
      const room = (height / width) * W - H;
      // The lot sits at the bottom, next to the tools (thumb reach); the scoreboard sits right above it.
      setBand(room >= 1.3 ? room : 0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(area);
    return () => ro.disconnect();
  }, [W, H]);

  const commit = (m: Move) => {
    setHint(null);
    play('slide');
    setHistory((h) => [...h, apply(h[h.length - 1], m)]);
  };

  /** Where a release ends: the red car with a clear road and a push to the right drives out. */
  const target = (d: Drag) => {
    const to = d.base + Math.round(d.off);
    if (d.car === 0 && d.hi === lot.w - lot.cars[0].len && d.off > 0.3) return d.hi;
    return to;
  };

  const cellPx = () => (lotRef.current ? lotRef.current.getBoundingClientRect().width / W : 40);

  const onDown = (e: PointerEvent<HTMLButtonElement>, c: number) => {
    if (done || dragRef.current) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setTouched(true);
    const car = lot.cars[c];
    const [lo, hi] = range(lot, pos, c);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ car: c, pointer: e.pointerId, start: car.h ? e.clientX : e.clientY, base: pos[c], lo, hi, off: 0, moved: false, bumped: false });
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointer !== e.pointerId) return;
    const car = lot.cars[d.car];
    const raw = ((car.h ? e.clientX : e.clientY) - d.start) / cellPx();
    const off = Math.max(d.lo - d.base, Math.min(d.hi - d.base, raw));
    const pushing = Math.abs(raw - off) > 0.25;
    if (pushing && !d.bumped) {
      play('bump');
      buzz(15);
    }
    setDrag({ ...d, off, moved: d.moved || Math.abs(raw) > 0.15, bumped: pushing ? true : Math.abs(raw - off) < 0.05 ? false : d.bumped });
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointer !== e.pointerId) return;
    setDrag(null);
    const to = target(d);
    if (to !== d.base) return commit({ car: d.car, to });
    if (!d.moved) tap(d.car);
  };
  /** The finger was taken away (scroll, system gesture): drop the drag without a move. */
  const onCancel = (e: PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (d && d.pointer === e.pointerId) setDrag(null);
  };

  /**
   * A tap: the red car with a clear road drives out; the glowing hint car shows where it goes,
   * then takes its hint step; any other car wiggles along its road.
   */
  const tap = (c: number) => {
    if (c === 0 && roadClear(lot, pos)) return commit({ car: 0, to: lot.w - lot.cars[0].len });
    if (hint && hint.move.car === c) {
      if (hint.step === 1) return setHint({ ...hint, step: 2 });
      return commit(hint.move);
    }
    const [lo, hi] = range(lot, pos, c);
    if (lo === hi) {
      play('deny');
      buzz(15);
    }
    setWiggle({ car: c, n: (wiggle?.n ?? 0) + 1 });
  };

  // Keyboard: arrows choose where the car goes (like a drag), Enter or Space (or leaving the car) confirms,
  // so one slide is one move however far it goes. Esc puts it back.
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, c: number) => {
    if (done) return;
    const car = lot.cars[c];
    const d = dragRef.current;
    const step = car.h ? { ArrowLeft: -1, ArrowRight: 1 }[e.key] : { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (d && d.pointer === -1 && d.car === c) {
        setDrag(null);
        const to = target(d);
        return to !== d.base ? commit({ car: c, to }) : tap(c);
      }
      return tap(c);
    }
    if (e.key === 'Escape' && d?.pointer === -1) return setDrag(null);
    if (!step) return;
    e.preventDefault();
    if (d && d.pointer !== -1) return;
    const [lo, hi] = range(lot, pos, c);
    const cur = d && d.car === c ? d : { car: c, pointer: -1, start: 0, base: pos[c], lo, hi, off: 0, moved: true, bumped: false };
    const off = cur.off + step;
    if (cur.base + off < lo || cur.base + off > hi) return play('bump');
    setDrag({ ...cur, off });
  };
  const onBlur = (c: number) => {
    const d = dragRef.current;
    if (!d || d.pointer !== -1 || d.car !== c) return;
    setDrag(null);
    if (d.off) commit({ car: c, to: target(d) });
  };

  const showHint = () => {
    if (hint) {
      if (hint.step === 1) setHint({ ...hint, step: 2 });
      return;
    }
    const m = findHint(lot, pos);
    if (!m) return;
    play('pop');
    setHintUsed(true);
    setHint({ move: m, step: 1 });
  };

  const box = (car: Car, p: number): CSSProperties => {
    const x = car.h ? p : car.fixed;
    const y = car.h ? car.fixed : p;
    return {
      left: `${((F + x) / W) * 100}%`,
      top: `${((F + y) / H) * 100}%`,
      width: `${((car.h ? car.len : 1) / W) * 100}%`,
      height: `${((car.h ? 1 : car.len) / H) * 100}%`,
    };
  };

  const redRow = lot.cars[0].fixed;
  const left = lot.w - lot.cars[0].len - pos[0];
  const overPar = !done && moves >= stage.par;
  const starRow = (
    <span className="parking-stars" aria-label={`지금 받을 수 있는 별 ${best}개`}>
      {[1, 2, 3].map((k) => <i key={k} className={k <= best ? 'on' : ''}>★</i>)}
    </span>
  );
  const count = (
    <span className={`parking-count${overPar ? ' over' : ''}`}>
      움직인 횟수 <b>{moves}</b> · 목표 {stage.par}번
    </span>
  );
  let message: ReactNode = null;
  if (done) message = '빵빵! 빨간 차가 나갔어요!';
  else if (hint?.step === 1) message = '반짝이는 차를 움직여 볼까요?';
  else if (hint?.step === 2) message = '점선 자리로! 누르면 움직여요';
  else if (!touched && moves === 0 && stage.tip) message = stage.tip;
  else if (clear) message = '길이 열렸어요! 빨간 차를 밀어요';
  // With the scoreboard on screen the status line carries only words; otherwise it shows the count and stars
  // whenever there is nothing to say.
  const status = band ? (
    <span className="parking-msg">{message ?? (hintUsed ? '힌트를 써서 별 2개까지' : '빨간 차를 출구로!')}</span>
  ) : message ? (
    <span className="parking-msg">
      {message}
      {hint && <small> · 별 2개까지</small>}
    </span>
  ) : (
    <>
      {count} {starRow}
    </>
  );

  const demo = stage.demo && !touched && moves === 0;

  return (
    <LabLayout
      aspect={W / (H + band)}
      status={status}
      board={
        <div ref={wrapRef} className="parking-wrap">
          {band > 0 && (
            <div className="parking-board" style={{ height: `${(band / (H + band)) * 100}%` }}>
              <span className={`parking-big${overPar ? ' over' : ''}`} aria-hidden>
                <b>{moves}</b>
                <small>/ 목표 {stage.par}</small>
              </span>
              {starRow}
            </div>
          )}
          <div
            ref={lotRef}
            className={`parking-lot${done ? ' done' : ''}${clear ? ' clear' : ''}`}
            style={{ height: `${(H / (H + band)) * 100}%`, '--cw': `${100 / W}%`, '--ch': `${100 / H}%` } as CSSProperties}
            role="group"
            aria-label={`주차장 ${lot.w}×${lot.h}, 빨간 차는 출구까지 ${left}칸, 움직인 횟수 ${moves}, 목표 ${stage.par}번`}
          >
            <div className="parking-asphalt" style={{ left: `${(F / W) * 100}%`, top: `${(F / H) * 100}%`, width: `${(lot.w / W) * 100}%`, height: `${(lot.h / H) * 100}%`, backgroundSize: `${100 / lot.w}% ${100 / lot.h}%` }} />
            <div className="parking-exit" style={{ top: `${((F + redRow) / H) * 100}%`, height: `${(1 / H) * 100}%`, width: `${((F + 0.02) / W) * 100}%` }} aria-hidden>
              <span>▶</span>
            </div>
            <div className="parking-lane" style={{ top: `${((F + redRow) / H) * 100}%`, height: `${(1 / H) * 100}%`, left: `${(F / W) * 100}%`, width: `${(lot.w / W) * 100}%` }} aria-hidden />
            {lot.cones.map((i) => (
              <div key={`cone${i}`} className="parking-cone" style={box({ id: 'x', h: true, len: 1, fixed: Math.floor(i / lot.w) }, i % lot.w)} aria-hidden>
                <ConeArt />
              </div>
            ))}
            {hint?.step === 2 && (
              <div className="parking-ghost" style={{ ...box(lot.cars[hint.move.car], hint.move.to), '--car': colorOf(lot.cars[hint.move.car], hint.move.car) } as CSSProperties} aria-hidden />
            )}
            {lot.cars.map((car, c) => {
              const dragging = drag?.car === c;
              const p = pos[c] + (dragging ? drag.off : 0);
              const out = c === 0 && done && leaving;
              const style = box(car, out ? lot.w + 1.2 : p);
              const [lo, hi] = range(lot, pos, c);
              const cls = ['parking-car', car.h ? 'h' : 'v', c === 0 ? 'hero' : '', dragging ? 'drag' : '', hint?.move.car === c ? 'hinted' : '', out ? 'out' : '', wiggle?.car === c ? `wig${wiggle.n % 2}` : ''].filter(Boolean).join(' ');
              const name = c === 0 ? '빨간 차' : car.len === 4 ? `버스 ${car.id}` : car.len === 3 ? `트럭 ${car.id}` : `차 ${car.id}`;
              return (
                <button
                  key={car.id}
                  className={cls}
                  style={style}
                  data-car={car.id}
                  aria-label={`${name}, ${car.h ? '좌우' : '위아래'}로 움직여요${lo === hi ? ', 지금은 못 움직여요' : ''}`}
                  onPointerDown={(e) => onDown(e, c)}
                  onPointerMove={onMove}
                  onPointerUp={onUp}
                  onPointerCancel={onCancel}
                  onLostPointerCapture={onCancel}
                  onKeyDown={(e) => onKey(e, c)}
                  onBlur={() => onBlur(c)}
                  onAnimationEnd={() => setWiggle(null)}
                >
                  <CarArt len={car.len} vertical={!car.h} color={colorOf(car, c)} hero={c === 0} happy={c === 0 && (clear || done)} />
                </button>
              );
            })}
            {demo && (
              <div className="parking-demo" style={{ top: `${((F + redRow + 0.3) / H) * 100}%`, left: `${((F + pos[0] + 0.5) / W) * 100}%`, width: `${((lot.w - pos[0] - 1) / W) * 100}%`, height: `${(1 / H) * 100}%` }} aria-hidden>
                <span>👆</span>
              </div>
            )}
            {done && <div className="parking-confetti" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
          </div>
        </div>
      }
      controls={
        <>
          <LabTool icon="↩" label="되돌리기" disabled={moves === 0 || done} onClick={() => { setHint(null); setDrag(null); play('erase'); setHistory((h) => h.slice(0, -1)); }} />
          <LabTool icon="🔄" label="처음부터" disabled={(moves === 0 && !hintUsed) || done} onClick={() => { setHint(null); setDrag(null); setHintUsed(false); play('swish'); setHistory([start]); }} />
          <LabTool icon="💡" label="힌트" disabled={done || hint?.step === 2} pressed={!!hint} onClick={showHint} />
        </>
      }
    />
  );
}

function colorOf(car: Car, c: number) {
  if (c === 0) return RED;
  if (car.len === 4) return BUS;
  return COLORS[(c - 1) % COLORS.length];
}

/** A top-down car (truck for len 3, bus for len 4), drawn facing right and turned for vertical cars. */
function CarArt({ len, vertical, color, hero, happy }: { len: number; vertical: boolean; color: string; hero: boolean; happy: boolean }) {
  const L = len * 100;
  const body = len === 4 ? 'bus' : len === 3 ? 'truck' : 'car';
  const art = (
    <>
      {[18, L - 40].map((x) => [3, 85].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="22" height="12" rx="5" fill="#2b2d35" />))}
      <rect x="5" y="9" width={L - 10} height="82" rx={body === 'bus' ? 16 : 24} fill={color} />
      <rect x="5" y="9" width={L - 10} height="82" rx={body === 'bus' ? 16 : 24} fill="none" stroke="#0002" strokeWidth="4" />
      {body === 'truck' && (
        <>
          <rect x="14" y="17" width={L - 120} height="66" rx="10" fill="#fff" opacity="0.85" />
          {[0, 1, 2].map((k) => <rect key={k} x={30 + k * 50} y="26" width="26" height="48" rx="6" fill={color} opacity="0.35" />)}
          <rect x={L - 92} y="20" width="22" height="60" rx="9" fill="#bfe6ff" />
          <rect x={L - 62} y="22" width="40" height="56" rx="12" fill="#fff" opacity="0.28" />
        </>
      )}
      {body === 'bus' && (
        <>
          <rect x="14" y="30" width={L - 60} height="40" rx="8" fill="#fff" opacity="0.35" />
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={24 + k * 52} y="15" width="36" height="12" rx="4" fill="#bfe6ff" />)}
          {[0, 1, 2, 3, 4, 5].map((k) => <rect key={`b${k}`} x={24 + k * 52} y="73" width="36" height="12" rx="4" fill="#bfe6ff" />)}
          <rect x={L - 44} y="20" width="20" height="60" rx="8" fill="#bfe6ff" />
          <rect x="40" y="44" width={L - 120} height="12" rx="6" fill="#0002" />
        </>
      )}
      {body === 'car' && (
        <>
          <rect x={L * 0.24} y="19" width={L * 0.5} height="62" rx="16" fill="#fff" opacity="0.3" />
          <rect x={L * 0.6} y="22" width={L * 0.13} height="56" rx="9" fill="#bfe6ff" />
          <rect x={L * 0.22} y="25" width={L * 0.08} height="50" rx="7" fill="#bfe6ff" opacity="0.8" />
        </>
      )}
      <circle cx={L - 12} cy="25" r="6" fill="#ffe680" />
      <circle cx={L - 12} cy="75" r="6" fill="#ffe680" />
      <rect x="7" y="21" width="5" height="14" rx="2" fill="#ff8a80" />
      <rect x="7" y="65" width="5" height="14" rx="2" fill="#ff8a80" />
      {hero && (
        <g>
          <circle cx={L * 0.665} cy="38" r={happy ? 11 : 9} fill="#fff" />
          <circle cx={L * 0.665} cy="62" r={happy ? 11 : 9} fill="#fff" />
          <circle cx={L * 0.665 + 3} cy="38" r={happy ? 6 : 4.5} fill="#222" />
          <circle cx={L * 0.665 + 3} cy="62" r={happy ? 6 : 4.5} fill="#222" />
          {happy ? (
            <path d={`M ${L * 0.84} 34 Q ${L * 0.93} 50 ${L * 0.84} 66`} stroke="#7a1a1d" strokeWidth="6" fill="#ffb3b3" strokeLinecap="round" />
          ) : (
            <path d={`M ${L * 0.86} 38 Q ${L * 0.9} 50 ${L * 0.86} 62`} stroke="#7a1a1d" strokeWidth="5" fill="none" strokeLinecap="round" />
          )}
        </g>
      )}
    </>
  );
  return (
    <svg viewBox={vertical ? `0 0 100 ${L}` : `0 0 ${L} 100`} preserveAspectRatio="none" aria-hidden>
      {vertical ? <g transform="translate(100 0) rotate(90)">{art}</g> : art}
    </svg>
  );
}

function ConeArt() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <ellipse cx="50" cy="84" rx="38" ry="10" fill="#0003" />
      <rect x="14" y="74" width="72" height="12" rx="5" fill="#e8662b" />
      <path d="M 50 12 L 74 78 L 26 78 Z" fill="#ff7a33" />
      <path d="M 40 40 L 60 40 L 65 54 L 35 54 Z" fill="#fff" />
    </svg>
  );
}
