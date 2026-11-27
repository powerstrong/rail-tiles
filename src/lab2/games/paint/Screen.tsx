import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import { type Move, type PourCheck, type Puzzle, checkPour, deadEnd, isComplete, moves, parseBottles, pour, pourAmount, solve, solved, starsFor } from './model';
import type { PaintStage } from './stages';
import './paint.css';

/** Paint colours by id (see COLOUR_LETTERS) with a little shape each, so colours never rely on hue alone. */
const PAINTS = [
  { fill: '#ef5a5a', name: '빨강', mark: 'heart' },
  { fill: '#4a8fe7', name: '파랑', mark: 'drop' },
  { fill: '#f6c443', name: '노랑', mark: 'star' },
  { fill: '#4cbf6b', name: '초록', mark: 'leaf' },
  { fill: '#9b6ad8', name: '보라', mark: 'diamond' },
  { fill: '#f39a3c', name: '주황', mark: 'dot' },
  { fill: '#f58cc6', name: '분홍', mark: 'flower' },
  { fill: '#55cfd6', name: '하늘', mark: 'ring' },
] as const;

/** Bottle drawing units (SVG viewBox). One layer is LAYER tall. */
const BW = 60;
const LAYER = 30;
const TOP = 14;
const BASE = 8;
const bottleH = (cap: number) => TOP + cap * LAYER + BASE;
/** Cell = bottle + room around it (lift on select, gaps). */
const CELL_W = 76;
const cellH = (cap: number) => bottleH(cap) + 34;

const WHY: Record<Exclude<PourCheck, 'ok'>, string> = {
  same: '',
  empty: '빈 병은 부을 게 없어요',
  done: '다 채운 병이에요',
  full: '그 병은 꽉 찼어요',
  color: '같은 색 위에만 부을 수 있어요',
};

/** Pick the row count that makes bottles biggest in the space we have. */
function arrange(n: number, cap: number, w: number, h: number) {
  let best = { rows: 1, cols: n, scale: 0 };
  // Three bottles always stand on one shelf: pouring reads best side by side.
  for (let rows = 1; rows <= (n <= 3 ? 1 : 3); rows++) {
    const cols = Math.ceil(n / rows);
    if (rows > 1 && cols * (rows - 1) >= n) continue;
    const scale = Math.min(w / (cols * CELL_W), h / (rows * cellH(cap)), 2.6);
    // One shelf reads best for pouring; wrap only when it makes bottles clearly bigger.
    if (scale > best.scale * (rows > 1 ? 1.25 : 1)) best = { rows, cols, scale };
  }
  return best;
}

/** Bottle indexes per shelf row, as even as possible (bigger rows first): 7 in 3 rows = 3, 2, 2. */
function rowsOf(n: number, rows: number): number[][] {
  const out: number[][] = [];
  let i = 0;
  for (let r = 0; r < rows; r++) {
    const size = Math.ceil((n - i) / (rows - r));
    out.push(Array.from({ length: size }, (_, k) => i + k));
    i += size;
  }
  return out;
}

function Mark({ kind, x, y }: { kind: string; x: number; y: number }) {
  const t = `translate(${x} ${y})`;
  const p = { fill: '#fff', fillOpacity: 0.75, transform: t };
  switch (kind) {
    case 'heart': return <path {...p} d="M0 6 C-9 -1 -5 -8 0 -3 C5 -8 9 -1 0 6Z" />;
    case 'drop': return <path {...p} d="M0 -7 C4 -1 6 2 6 4 A6 6 0 0 1 -6 4 C-6 2 -4 -1 0 -7Z" />;
    case 'star': return <path {...p} d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 7 L0 3.8 L-4.5 7 L-3 1.5 L-7 -2 L-2 -2Z" />;
    case 'leaf': return <path {...p} d="M-6 6 C-6 -4 2 -7 7 -7 C7 0 3 6 -6 6Z" />;
    case 'diamond': return <path {...p} d="M0 -7 L6 0 L0 7 L-6 0Z" />;
    case 'dot': return <circle {...p} r={5} />;
    case 'flower': return <g {...p}><circle cx={0} cy={-4} r={3} /><circle cx={4} cy={0} r={3} /><circle cx={0} cy={4} r={3} /><circle cx={-4} cy={0} r={3} /></g>;
    default: return <circle transform={t} r={4.5} fill="none" stroke="#fff" strokeOpacity={0.8} strokeWidth={3} />;
  }
}

function BottleArt({ layers, cap, done, poured, pourKey, id }: { layers: readonly number[]; cap: number; done: boolean; poured: number; pourKey: number; id: string }) {
  const H = bottleH(cap);
  const bottom = H - BASE;
  const body = `M10 ${TOP - 2} L10 ${bottom - 16} Q10 ${bottom} 26 ${bottom} L34 ${bottom} Q50 ${bottom} 50 ${bottom - 16} L50 ${TOP - 2}Z`;
  return (
    <svg viewBox={`0 0 ${BW} ${H}`} className="paint-svg" aria-hidden>
      <defs>
        <clipPath id={`${id}-in`}>
          <path d={body} />
        </clipPath>
      </defs>
      <path d={body} className="paint-glass" />
      <g clipPath={`url(#${id}-in)`}>
        {layers.map((c, i) => {
          const y = bottom - (i + 1) * LAYER;
          const fresh = i >= layers.length - poured;
          return (
            <g key={fresh ? `${i}-${pourKey}` : i} className={fresh ? 'paint-fresh' : undefined} style={{ animationDelay: fresh ? `${(i - (layers.length - poured)) * 70}ms` : undefined }}>
              <rect x={0} y={y} width={BW} height={LAYER + 1} fill={PAINTS[c].fill} />
              <rect x={0} y={y} width={BW} height={4} fill="#fff" fillOpacity={0.22} />
              {!done && <Mark kind={PAINTS[c].mark} x={30} y={y + LAYER / 2 + 1} />}
            </g>
          );
        })}
      </g>
      <path d={`M16 ${TOP + 4} L16 ${bottom - 18}`} className="paint-shine" />
      <path d={body} className="paint-outline" />
      <rect x={6} y={TOP - 8} width={48} height={8} rx={4} className="paint-rim" />
      {done && (
        <g className="paint-happy">
          <rect x={20} y={0} width={20} height={10} rx={3} className="paint-cork" />
          <circle cx={23} cy={bottom - LAYER * cap * 0.55} r={3.2} fill="#3a2a2a" />
          <circle cx={37} cy={bottom - LAYER * cap * 0.55} r={3.2} fill="#3a2a2a" />
          <path d={`M23 ${bottom - LAYER * cap * 0.55 + 7} Q30 ${bottom - LAYER * cap * 0.55 + 13} 37 ${bottom - LAYER * cap * 0.55 + 7}`} stroke="#3a2a2a" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <circle cx={17} cy={bottom - LAYER * cap * 0.55 + 6} r={3.5} fill="#ff8fa3" fillOpacity={0.7} />
          <circle cx={43} cy={bottom - LAYER * cap * 0.55 + 6} r={3.5} fill="#ff8fa3" fillOpacity={0.7} />
        </g>
      )}
    </svg>
  );
}

interface Step { p: Puzzle; last: { move: Move; n: number } | null }

export default function PaintScreen({ stage, onCleared }: LabScreenProps<PaintStage>) {
  const start = useMemo<Puzzle>(() => ({ cap: stage.cap, bottles: parseBottles(stage.bottles) }), [stage]);
  const [history, setHistory] = useState<Step[]>(() => [{ p: start, last: null }]);
  const [sel, setSel] = useState(-1);
  const [shake, setShake] = useState<{ i: number; k: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tip, setTip] = useState<Move | 'stuck' | null>(null);
  const [won, setWon] = useState(false);
  /** Animate the last pour only right after it happens (not again after undo). */
  const [fresh, setFresh] = useState(false);
  const cur = history[history.length - 1];
  const p = cur.p;
  const used = history.length - 1;
  const done = solved(p);
  // A dead end is said right away, so nobody keeps pouring into a puzzle that can no longer finish.
  const stuck = useMemo(() => !solved(p) && (moves(p).length === 0 || deadEnd(p)), [p]);
  const uid = `paint-${stage.id}`;

  // Measure the board space so bottles can wrap into the rows that make them biggest.
  const boxRef = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ w: 340, h: 420 });
  useLayoutEffect(() => {
    const el = boxRef.current?.closest('.lab2-board') as HTMLElement | null;
    if (!el) return;
    const read = () => setSpace({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const lay = arrange(p.bottles.length, stage.cap, space.w, space.h);
  const cw = Math.floor(CELL_W * lay.scale);
  const ch = Math.floor(cellH(stage.cap) * lay.scale);

  const fired = useRef(false);
  useEffect(() => {
    if (!done || fired.current) return;
    fired.current = true;
    setWon(true);
    const t = window.setTimeout(() => onCleared(starsFor(used, stage.par)), 750);
    return () => clearTimeout(t);
  }, [done]);

  const tap = (i: number) => {
    if (done) return;
    // Picking up the hinted bottle keeps the hint on, so the bottle to pour into stays lit.
    if (!(tip && tip !== 'stuck' && sel < 0 && tip.from === i)) setTip(null);
    if (sel < 0) {
      const b = p.bottles[i];
      if (!b.length) { play('deny'); setShake({ i, k: Date.now() }); setMsg('먼저 물감이 든 병을 골라요'); return; }
      if (isComplete(b, p.cap)) { play('deny'); setShake({ i, k: Date.now() }); setMsg(WHY.done); return; }
      play('pickup');
      setMsg(null);
      setSel(i);
      return;
    }
    if (sel === i) { setSel(-1); setMsg(null); return; }
    const why = checkPour(p, sel, i);
    if (why !== 'ok') {
      play('deny');
      setShake({ i, k: Date.now() });
      setMsg(WHY[why]);
      setSel(-1);
      return;
    }
    const n = pourAmount(p, sel, i);
    const q = pour(p, sel, i);
    play(isComplete(q.bottles[i], q.cap) ? 'pop' : 'splash');
    setMsg(null);
    setSel(-1);
    setFresh(true);
    setHistory((h) => [...h, { p: q, last: { move: { from: sel, to: i }, n } }]);
  };

  const undo = () => { setFresh(false); setHistory((h) => h.slice(0, -1)); setSel(-1); setTip(null); setMsg(null); play('erase'); };
  const reset = () => { setFresh(false); setHistory([{ p: start, last: null }]); setSel(-1); setTip(null); setMsg(null); play('erase'); };
  const showHint = () => {
    const r = solve(p, 60000);
    setSel(-1);
    setMsg(null);
    if (!r || !r.path.length) { setTip('stuck'); play('deny'); return; }
    setTip(r.path[0]);
    play('pickup');
  };

  const firstTip = used === 0 && sel < 0 && !tip && !msg ? stage.tip : undefined;
  const status = done
    ? '🎉 모두 정리했어요!'
    : tip === 'stuck' || stuck
      ? '막혔어요! ↶ 되돌려 봐요'
      : tip
        ? `💡 ${tip.from + 1}번 병을 ${tip.to + 1}번 병에 부어요`
        : msg ?? (sel >= 0 && used === 0 && stage.tip ? stage.tip : null) ?? firstTip ?? (sel >= 0 ? '어느 병에 부을까요?' : `🎯 목표 ${stage.par}번 · 부은 횟수 ${used}`);

  return (
    <LabLayout
      aspect={space.w > 0 && space.h > 0 ? space.w / space.h : 1}
      status={<span className={msg || stuck || tip === 'stuck' ? 'paint-warn' : undefined}>{status}</span>}
      board={
        <div ref={boxRef} className={`paint-board${won ? ' won' : ''}`} role="group" aria-label="물감 병들">
          <div className="paint-shelf" style={{ '--cw': `${cw}px`, '--ch': `${ch}px` } as CSSProperties}>
            {rowsOf(p.bottles.length, lay.rows).map((row, r) => (
              <div key={r} className="paint-row">
              {row.map((i) => {
                const b = p.bottles[i];
                const complete = isComplete(b, p.cap);
                const hintFrom = tip && tip !== 'stuck' && tip.from === i;
                const hintTo = tip && tip !== 'stuck' && tip.to === i;
                const last = fresh && cur.last && cur.last.move.to === i ? cur.last.n : 0;
                const tipped = fresh && cur.last && cur.last.move.from === i;
                const names = b.map((c) => PAINTS[c].name).join(' ');
                return (
                  <button
                    key={i}
                    className={['paint-bottle', sel === i && 'up', complete && 'full', hintFrom && 'hint-from', hintTo && 'hint-to', sel >= 0 && sel !== i && checkPour(p, sel, i) === 'ok' && 'can'].filter(Boolean).join(' ')}
                    style={{ '--i': i } as CSSProperties}
                    data-hint={hintFrom ? 'from' : hintTo ? 'to' : undefined}
                    aria-pressed={sel === i}
                    aria-label={`${i + 1}번 병, ${b.length ? `아래부터 ${names}` : '비었음'}${complete ? ', 다 채움' : ''}`}
                    onClick={() => tap(i)}
                  >
                    <span key={`${shake && shake.i === i ? shake.k : 's'}-${tipped ? used : 0}`} className={`paint-art${shake && shake.i === i ? ' shake' : ''}${tipped ? ' tipped' : ''}`}>
                      <BottleArt layers={b} cap={p.cap} done={complete} poured={last} pourKey={used} id={`${uid}-${i}`} />
                    </span>
                    <span className="paint-num" aria-hidden>{i + 1}</span>
                  </button>
                );
              })}
              </div>
            ))}
          </div>
          {won && (
            <div className="paint-confetti" aria-hidden>
              {Array.from({ length: 14 }, (_, k) => (
                <i key={k} style={{ '--k': k, background: PAINTS[k % PAINTS.length].fill } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={used === 0 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={used === 0 || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
        </>
      }
    />
  );
}
