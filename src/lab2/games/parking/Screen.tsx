import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './parking.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { ParkingStage } from './index';
import { type Car, type Move, type Pos, apply, hint as findHint, isOut, parseLot, range, starsFor } from './model';

/** Curb width around the lot, in cells. */
const F = 0.42;
const COLORS = ['#4f8fe8', '#f2a93b', '#5cbf72', '#a77be0', '#33b6c2', '#f07fb0', '#8d9bb3', '#e2bd2f', '#69c99a', '#c98a5a', '#6f7fe0', '#ef8c5a', '#4cb0e8', '#b4c94a', '#d77ad0', '#7aa7b8', '#e86a6a'];

interface Drag {
  car: number;
  /** Pointer start along the car's axis, px. */
  start: number;
  base: number;
  lo: number;
  hi: number;
  off: number;
  moved: boolean;
  bumped: boolean;
}

export default function ParkingScreen({ stage, onCleared }: LabScreenProps<ParkingStage>) {
  const { lot, start } = useMemo(() => parseLot(stage.rows), [stage]);
  const [history, setHistory] = useState<Pos[]>(() => [start]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hint, setHint] = useState<Move | null>(null);
  const [wiggle, setWiggle] = useState<{ car: number; n: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const lotRef = useRef<HTMLDivElement>(null);
  const pos = history[history.length - 1];
  const moves = history.length - 1;
  const done = isOut(lot, pos);
  const W = lot.w + 2 * F;
  const H = lot.h + 2 * F;

  useEffect(() => {
    if (!done) return;
    play('depart');
    setLeaving(false);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t1 = window.setTimeout(() => setLeaving(true), reduce ? 0 : 60);
    const t2 = window.setTimeout(() => onCleared(starsFor(moves, stage.par)), reduce ? 150 : 900);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [done]);

  const commit = (m: Move) => {
    setHint(null);
    play('slide');
    setHistory((h) => [...h, apply(h[h.length - 1], m)]);
  };

  const cellPx = () => (lotRef.current ? lotRef.current.getBoundingClientRect().width / W : 40);

  const onDown = (e: PointerEvent<HTMLButtonElement>, c: number) => {
    if (done || drag) return;
    const car = lot.cars[c];
    const [lo, hi] = range(lot, pos, c);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ car: c, start: car.h ? e.clientX : e.clientY, base: pos[c], lo, hi, off: 0, moved: false, bumped: false });
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag) return;
    const car = lot.cars[drag.car];
    const raw = ((car.h ? e.clientX : e.clientY) - drag.start) / cellPx();
    const off = Math.max(drag.lo - drag.base, Math.min(drag.hi - drag.base, raw));
    const pushing = Math.abs(raw - off) > 0.25;
    if (pushing && !drag.bumped) play('bump');
    setDrag({ ...drag, off, moved: drag.moved || Math.abs(raw) > 0.15, bumped: pushing ? true : Math.abs(raw - off) < 0.05 ? false : drag.bumped });
  };
  const onUp = () => {
    if (!drag) return;
    const to = drag.base + Math.round(drag.off);
    const c = drag.car;
    setDrag(null);
    if (to !== drag.base) return commit({ car: c, to });
    if (!drag.moved) tap(c);
  };
  /** A tap: the glowing hint car takes its hint step; any other car wiggles along its road. */
  const tap = (c: number) => {
    if (hint && hint.car === c) return commit(hint);
    const [lo, hi] = range(lot, pos, c);
    if (lo === hi) play('deny');
    setWiggle({ car: c, n: (wiggle?.n ?? 0) + 1 });
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, c: number) => {
    const car = lot.cars[c];
    const d = car.h ? { ArrowLeft: -1, ArrowRight: 1 }[e.key] : { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      return tap(c);
    }
    if (!d || done) return;
    e.preventDefault();
    const [lo, hi] = range(lot, pos, c);
    const to = pos[c] + d;
    if (to < lo || to > hi) return play('bump');
    commit({ car: c, to });
  };

  const showHint = () => {
    const m = findHint(lot, pos);
    if (!m) return;
    play('pop');
    setHint(m);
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
  const status = done
    ? '빵빵! 빨간 차가 나갔어요!'
    : hint
      ? '반짝이는 차를 눌러 보세요'
      : `움직인 횟수 ${moves} · 목표 ${stage.par}번`;

  return (
    <LabLayout
      aspect={W / H}
      status={status}
      board={
        <div
          ref={lotRef}
          className={`parking-lot${done ? ' done' : ''}`}
          style={{ '--cw': `${100 / W}%`, '--ch': `${100 / H}%`, '--fx': `${(F / W) * 100}%`, '--fy': `${(F / H) * 100}%` } as CSSProperties}
          role="group"
          aria-label={`주차장 ${lot.w}×${lot.h}, 빨간 차는 출구까지 ${left}칸`}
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
          {hint && (
            <div className="parking-ghost" style={{ ...box(lot.cars[hint.car], hint.to), '--car': hint.car === 0 ? '#e5484d' : COLORS[(hint.car - 1) % COLORS.length] } as CSSProperties} aria-hidden />
          )}
          {lot.cars.map((car, c) => {
            const dragging = drag?.car === c;
            const p = pos[c] + (dragging ? drag.off : 0);
            const out = c === 0 && done && leaving;
            const style = box(car, out ? lot.w + 1.2 : p);
            const color = c === 0 ? '#e5484d' : COLORS[(c - 1) % COLORS.length];
            const [lo, hi] = range(lot, pos, c);
            const cls = ['parking-car', car.h ? 'h' : 'v', c === 0 ? 'hero' : '', dragging ? 'drag' : '', hint?.car === c ? 'hinted' : '', out ? 'out' : '', wiggle?.car === c ? `wig${wiggle.n % 2}` : ''].filter(Boolean).join(' ');
            return (
              <button
                key={car.id}
                className={cls}
                style={style}
                data-car={car.id}
                aria-label={`${c === 0 ? '빨간 차' : car.len === 3 ? `트럭 ${car.id}` : `차 ${car.id}`}, ${car.h ? '좌우' : '위아래'}로 움직여요${lo === hi ? ', 지금은 못 움직여요' : ''}`}
                onPointerDown={(e) => onDown(e, c)}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => onKey(e, c)}
                onAnimationEnd={() => setWiggle(null)}
              >
                <CarArt len={car.len} vertical={!car.h} color={color} hero={c === 0} />
              </button>
            );
          })}
          {done && <div className="parking-confetti" aria-hidden>{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={moves === 0 || done} onClick={() => { setHint(null); play('erase'); setHistory((h) => h.slice(0, -1)); }} />
          <LabTool icon="⟲" label="처음부터" disabled={moves === 0 || done} onClick={() => { setHint(null); setHistory([start]); }} />
          <LabTool icon="💡" label="힌트" disabled={done} pressed={!!hint} onClick={showHint} />
        </>
      }
    />
  );
}

/** A top-down car (or truck for len 3), drawn facing right and turned for vertical cars. */
function CarArt({ len, vertical, color, hero }: { len: number; vertical: boolean; color: string; hero: boolean }) {
  const L = len * 100;
  const truck = len === 3;
  const art = (
    <>
      {[18, L - 40].map((x) => [3, 85].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="22" height="12" rx="5" fill="#2b2d35" />))}
      <rect x="5" y="9" width={L - 10} height="82" rx="24" fill={color} />
      <rect x="5" y="9" width={L - 10} height="82" rx="24" fill="none" stroke="#0002" strokeWidth="4" />
      {truck ? (
        <>
          <rect x="14" y="17" width={L - 120} height="66" rx="10" fill="#fff" opacity="0.85" />
          {[0, 1, 2].map((k) => <rect key={k} x={30 + k * 50} y="26" width="26" height="48" rx="6" fill={color} opacity="0.35" />)}
          <rect x={L - 92} y="20" width="22" height="60" rx="9" fill="#bfe6ff" />
          <rect x={L - 62} y="22" width="40" height="56" rx="12" fill="#fff" opacity="0.28" />
        </>
      ) : (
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
          <circle cx={L * 0.665} cy="38" r="9" fill="#fff" />
          <circle cx={L * 0.665} cy="62" r="9" fill="#fff" />
          <circle cx={L * 0.665 + 3} cy="38" r="4.5" fill="#222" />
          <circle cx={L * 0.665 + 3} cy="62" r="4.5" fill="#222" />
          <path d={`M ${L * 0.86} 38 Q ${L * 0.9} 50 ${L * 0.86} 62`} stroke="#7a1a1d" strokeWidth="5" fill="none" strokeLinecap="round" />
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
