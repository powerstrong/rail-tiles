import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout } from '../../kit';
import type { LabScreenProps } from '../../types';
import {
  type Move, type PourCheck, type Puzzle, checkPour, deadEnd, hintFor, isComplete, moves, parseBottles, parseTags, pour, pourAmount,
  solved, starLimits, starsFor, tagOf, topRun, undosNeeded,
} from './model';
import type { PaintStage } from './stages';
import './paint.css';

/** Paint colours by id (see COLOUR_LETTERS) with a little shape each, so colours never rely on hue alone. */
const PAINTS = [
  { fill: '#cf3434', name: '빨강', mark: 'heart' },
  { fill: '#4a8fe7', name: '파랑', mark: 'drop' },
  { fill: '#f6c443', name: '노랑', mark: 'star' },
  { fill: '#4cbf6b', name: '초록', mark: 'leaf' },
  { fill: '#9b6ad8', name: '보라', mark: 'diamond' },
  { fill: '#f28a2e', name: '주황', mark: 'dot' },
  { fill: '#f9a9d4', name: '분홍', mark: 'flower' },
  { fill: '#55cfd6', name: '하늘', mark: 'ring' },
] as const;

/** Bottle drawing units (SVG viewBox). Small bottles get taller layers so early stages fill the screen. */
const BW = 60;
const layerH = (cap: number) => (cap <= 2 ? 76 : cap === 3 ? 50 : 30);
const TOP = 14;
const BASE = 8;
const bottleH = (cap: number) => TOP + cap * layerH(cap) + BASE;
/** Cell = bottle + room around it (lift on select, number label, gaps). */
const CELL_W = 74;
/** Room under a bottle for its number; short screens (Flip cover) use a smaller label. */
const cellH = (cap: number, compact = false) => bottleH(cap) + (compact ? 20 : 32);
/** Pour animation length (ms); the paint lands at POUR_AT. */
const POUR_MS = 460;
const POUR_AT = 170;

const WHY: Record<Exclude<PourCheck, 'ok' | 'tag'>, string> = {
  same: '',
  empty: '빈 병은 부을 게 없어요',
  done: '다 채운 병이에요',
  full: '그 병은 꽉 찼어요',
  color: '같은 색 위에만 부을 수 있어요',
};
const whyNot = (p: Puzzle, c: PourCheck, to: number) => (c === 'tag' ? `이 병에는 ${PAINTS[tagOf(p, to)].name}만 넣어요` : c === 'ok' ? '' : WHY[c]);
const TIMES = ['', '한 번만', '두 번', '세 번', '네 번', '다섯 번'];

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Pick the row count that makes bottles biggest in the space we have. */
function arrange(n: number, cap: number, w: number, h: number, compact: boolean) {
  let best = { rows: 1, cols: n, scale: 0 };
  // Three bottles always stand on one shelf: pouring reads best side by side.
  for (let rows = 1; rows <= (n <= 3 ? 1 : 3); rows++) {
    const cols = Math.ceil(n / rows);
    if (rows > 1 && cols * (rows - 1) >= n) continue;
    const scale = Math.min(w / (cols * CELL_W), h / (rows * cellH(cap, compact)), 3.2);
    // One shelf reads best for pouring; wrap only when it makes bottles clearly bigger.
    if (scale > best.scale * (rows > 1 && best.rows === 1 ? 1.15 : 1)) best = { rows, cols, scale };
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

function Mark({ kind, x, y, k = 1, opacity = 0.8 }: { kind: string; x: number; y: number; k?: number; opacity?: number }) {
  const t = `translate(${x} ${y}) scale(${k})`;
  const p = { fill: '#fff', fillOpacity: opacity, transform: t };
  switch (kind) {
    case 'heart': return <path {...p} d="M0 6 C-9 -1 -5 -8 0 -3 C5 -8 9 -1 0 6Z" />;
    case 'drop': return <path {...p} d="M0 -7 C4 -1 6 2 6 4 A6 6 0 0 1 -6 4 C-6 2 -4 -1 0 -7Z" />;
    case 'star': return <path {...p} d="M0 -7 L2 -2 L7 -2 L3 1.5 L4.5 7 L0 3.8 L-4.5 7 L-3 1.5 L-7 -2 L-2 -2Z" />;
    case 'leaf': return <path {...p} d="M-6 6 C-6 -4 2 -7 7 -7 C7 0 3 6 -6 6Z" />;
    case 'diamond': return <path {...p} d="M0 -7 L6 0 L0 7 L-6 0Z" />;
    case 'dot': return <circle {...p} r={5.5} />;
    case 'flower': return <g {...p}><circle cx={0} cy={-4} r={3} /><circle cx={4} cy={0} r={3} /><circle cx={0} cy={4} r={3} /><circle cx={-4} cy={0} r={3} /></g>;
    case 'q': return <text transform={t} textAnchor="middle" dominantBaseline="central" fontSize={16} fontWeight={900} fill="#fff">?</text>;
    default: return <circle transform={t} r={4.5} fill="none" stroke="#fff" strokeOpacity={opacity} strokeWidth={3} />;
  }
}

function BottleArt({ layers, cap, done, poured, pourKey, hiddenBelow, tag, id }: {
  layers: readonly number[]; cap: number; done: boolean; poured: number; pourKey: number; hiddenBelow: number; tag: number; id: string;
}) {
  const L = layerH(cap);
  const H = bottleH(cap);
  const bottom = H - BASE;
  // Marks grow with the layer, so they stay readable on small bottles.
  const mk = Math.min(1.7, L / 22);
  const body = `M10 ${TOP - 2} L10 ${bottom - 16} Q10 ${bottom} 26 ${bottom} L34 ${bottom} Q50 ${bottom} 50 ${bottom - 16} L50 ${TOP - 2}Z`;
  const face = bottom - L * cap * 0.55;
  return (
    <svg viewBox={`0 0 ${BW} ${H}`} className="paint-svg" aria-hidden>
      <defs>
        <clipPath id={`${id}-in`}>
          <path d={body} />
        </clipPath>
      </defs>
      <path d={body} className="paint-glass" style={tag >= 0 ? { fill: `color-mix(in srgb, ${PAINTS[tag].fill} 22%, var(--card))` } : undefined} />
      <g clipPath={`url(#${id}-in)`}>
        {layers.map((c, i) => {
          const y = bottom - (i + 1) * L;
          const fresh = i >= layers.length - poured;
          const hidden = !done && i < hiddenBelow;
          return (
            <g key={fresh ? `${i}-${pourKey}` : i} className={fresh ? 'paint-fresh' : hidden ? 'paint-hidden' : undefined} style={{ animationDelay: fresh ? `${(i - (layers.length - poured)) * 60}ms` : undefined }}>
              <rect x={0} y={y} width={BW} height={L + 1} fill={hidden ? '#77707f' : PAINTS[c].fill} />
              <rect x={0} y={y} width={BW} height={4} fill="#fff" fillOpacity={0.22} />
              {hidden && <rect x={0} y={y + L - 1.5} width={BW} height={1.5} fill="#000" fillOpacity={0.25} />}
              {!done && <Mark kind={hidden ? 'q' : PAINTS[c].mark} x={30} y={y + L / 2 + 1} k={mk} />}
            </g>
          );
        })}
      </g>
      <path d={`M16 ${TOP + 4} L16 ${bottom - 18}`} className="paint-shine" />
      <path d={body} className="paint-outline" style={tag >= 0 ? { stroke: PAINTS[tag].fill, opacity: 1 } : undefined} />
      <rect x={6} y={TOP - 8} width={48} height={8} rx={4} className="paint-rim" />
      {tag >= 0 && !done && (
        // The name tag: a little label hanging on the neck with the colour's shape.
        <g className="paint-tag">
          <rect x={16} y={TOP + 4} width={28} height={24} rx={7} fill={PAINTS[tag].fill} stroke="#fff" strokeWidth={2.5} />
          <Mark kind={PAINTS[tag].mark} x={30} y={TOP + 16} k={1.15} opacity={0.95} />
        </g>
      )}
      {done && (
        <g className="paint-happy">
          <rect x={20} y={0} width={20} height={10} rx={3} className="paint-cork" />
          <circle cx={23} cy={face} r={3.2} fill="#3a2a2a" />
          <circle cx={37} cy={face} r={3.2} fill="#3a2a2a" />
          <path d={`M23 ${face + 7} Q30 ${face + 13} 37 ${face + 7}`} stroke="#3a2a2a" strokeWidth={2.6} fill="none" strokeLinecap="round" />
          <circle cx={17} cy={face + 6} r={3.5} fill="#ff8fa3" fillOpacity={0.7} />
          <circle cx={43} cy={face + 6} r={3.5} fill="#ff8fa3" fillOpacity={0.7} />
        </g>
      )}
    </svg>
  );
}

/** Same look as the lab's LabTool, plus a class (the undo button pulses when stuck). */
function Tool({ icon, label, onClick, disabled, className }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button className={`lab2-tool${className ? ` ${className}` : ''}`} onClick={onClick} disabled={disabled} aria-label={label}>
      <span className="lab2-tool-icon" aria-hidden>{icon}</span>
      <span className="lab2-tool-label">{label}</span>
    </button>
  );
}

interface Step { p: Puzzle; last: { move: Move; n: number } | null }
interface PourAnim { k: number; from: number; dx: number; dy: number; rot: number; colour: number; sx: number; sy: number; sh: number; landed: boolean }

/** Index where each bottle's top colour starts: layers below it are still hidden ('?'). */
const coverOf = (p: Puzzle) => p.bottles.map((b) => b.length - topRun(b));

export default function PaintScreen({ stage, onCleared }: LabScreenProps<PaintStage>) {
  const start = useMemo<Puzzle>(() => {
    const tags = parseTags(stage.tags, stage.bottles.length);
    return tags ? { cap: stage.cap, bottles: parseBottles(stage.bottles), tags } : { cap: stage.cap, bottles: parseBottles(stage.bottles) };
  }, [stage]);
  const [history, setHistory] = useState<Step[]>(() => [{ p: start, last: null }]);
  const [sel, setSel] = useState(-1);
  const [shake, setShake] = useState<{ i: number; k: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [tip, setTip] = useState<Move | 'limit' | null>(null);
  /** A hint was used this run: ★★ at most (the hint button says so). */
  const [hinted, setHinted] = useState(false);
  const [won, setWon] = useState(false);
  /** Hidden stages: layers below this index stay '?'. Uncovered layers stay shown after an undo. */
  const [low, setLow] = useState<number[]>(() => (stage.hidden ? coverOf(start) : start.bottles.map(() => 0)));
  /** Animate the last pour only right after it happens (not again after undo). */
  const [fresh, setFresh] = useState(false);
  const [anim, setAnim] = useState<PourAnim | null>(null);
  /** Sparkle on the bottle that was just finished. */
  const [burst, setBurst] = useState<{ i: number; k: number; colour: number } | null>(null);
  const lastDone = useRef(0);
  const cur = history[history.length - 1];
  const p = cur.p;
  const used = history.length - 1;
  const done = solved(p);
  // A dead end is said right away, so nobody keeps pouring into a puzzle that can no longer finish.
  const stuck = useMemo(() => !solved(p) && (moves(p).length === 0 || deadEnd(p)), [p]);
  const backSteps = useMemo(() => (stuck ? Math.max(1, undosNeeded(history.map((h) => h.p))) : 0), [stuck, history]);
  const uid = `paint-${stage.id}`;
  const limits = starLimits(stage.par);

  // Measure the board space so bottles can wrap into the rows that make them biggest.
  const boxRef = useRef<HTMLDivElement>(null);
  const shelfRef = useRef<HTMLDivElement>(null);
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
  const compact = space.h < 300;
  const lay = arrange(p.bottles.length, stage.cap, space.w, space.h, compact);
  const cw = Math.floor(CELL_W * lay.scale);
  const ch = Math.floor(cellH(stage.cap, compact) * lay.scale);

  const fired = useRef(false);
  useEffect(() => {
    if (!done || fired.current) return;
    fired.current = true;
    setWon(true);
    const t = window.setTimeout(() => onCleared(starsFor(used, stage.par, hinted)), reducedMotion() ? 750 : 1000);
    return () => clearTimeout(t);
  }, [done]);

  // Pour animation: land the paint, then bring the bottle home.
  useEffect(() => {
    if (!anim) return;
    const k = anim.k;
    const a = window.setTimeout(() => setAnim((x) => (x && x.k === k ? { ...x, landed: true } : x)), POUR_AT);
    const b = window.setTimeout(() => setAnim((x) => (x && x.k === k ? null : x)), POUR_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [anim?.k]);

  /** Where the lifted bottle flies to (above and beside the target) and where the stream falls. */
  const flight = (from: number, to: number, before: Puzzle, colour: number): PourAnim | null => {
    const shelf = shelfRef.current;
    if (!shelf || reducedMotion()) return null;
    const sb = shelf.querySelector<HTMLElement>(`[data-b="${from}"] .paint-art`);
    const tb = shelf.querySelector<HTMLElement>(`[data-b="${to}"] .paint-svg`);
    if (!sb || !tb) return null;
    const home = shelf.getBoundingClientRect();
    const s = sb.getBoundingClientRect();
    const t = tb.getBoundingClientRect();
    // Come in from the side the bottle starts on, and tip towards the target.
    const side = t.left + t.width / 2 >= s.left + s.width / 2 ? -1 : 1;
    const unit = t.height / bottleH(before.cap);
    const cx = t.left + t.width / 2 + side * s.height * 0.34;
    const cy = t.top - s.height * 0.28;
    const surface = t.top + (bottleH(before.cap) - BASE - before.bottles[to].length * layerH(before.cap)) * unit;
    const sy = t.top - s.height * 0.1;
    return {
      k: Date.now(), from, colour, landed: false,
      dx: cx - (s.left + s.width / 2), dy: cy - (s.top + s.height / 2), rot: side * -64,
      sx: t.left + t.width / 2 - home.left, sy: sy - home.top, sh: Math.max(8, surface - sy),
    };
  };

  const tap = (i: number) => {
    if (done) return;
    // Picking up the hinted bottle keeps the hint on, so the bottle to pour into stays lit.
    if (!(tip && tip !== 'limit' && sel < 0 && tip.from === i)) setTip(null);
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
    const c = checkPour(p, sel, i);
    if (c !== 'ok') {
      // The bottle stays picked up, so trying another bottle is one tap.
      play('deny');
      setShake({ i, k: Date.now() });
      setMsg(whyNot(p, c, i));
      return;
    }
    const n = pourAmount(p, sel, i);
    const q = pour(p, sel, i);
    const colour = p.bottles[sel][p.bottles[sel].length - 1];
    if (isComplete(q.bottles[i], q.cap)) {
      const now = Date.now();
      play('pop');
      // Two bottles finished close together: a little combo cheer.
      if (now - lastDone.current < 4000 && !solved(q)) window.setTimeout(() => play('thanks'), 160);
      lastDone.current = now;
      setBurst({ i, k: now, colour });
    } else play('splash');
    if (stage.hidden) {
      const cover = coverOf(q);
      setLow((l) => l.map((x, b) => Math.min(x, cover[b])));
    }
    setAnim(flight(sel, i, p, colour));
    setMsg(null);
    setSel(-1);
    setFresh(true);
    setHistory((h) => [...h, { p: q, last: { move: { from: sel, to: i }, n } }]);
  };

  const clearUi = () => { setFresh(false); setAnim(null); setBurst(null); setSel(-1); setTip(null); setMsg(null); };
  const undo = () => { clearUi(); setHistory((h) => h.slice(0, -1)); play('erase'); };
  const reset = () => {
    clearUi();
    setHistory([{ p: start, last: null }]);
    if (stage.hidden) setLow(coverOf(start));
    play('erase');
  };
  const showHint = () => {
    setSel(-1);
    setMsg(null);
    const r = hintFor(p);
    if (r === 'dead') { play('deny'); return; }
    if (r === 'limit') { setTip('limit'); return; }
    setTip(r);
    setHinted(true);
    play('pickup');
  };

  const hintTip = tip && tip !== 'limit' ? tip : null;
  const status = done
    ? used <= stage.par && !hinted ? '👑 가장 적게 부었어요!' : '🎉 모두 정리했어요!'
    : stuck
      ? `막혔어요! ↶ ${TIMES[backSteps] ?? `${backSteps}번`} 되돌려 봐요`
      : tip === 'limit'
        ? '힌트를 아직 못 찾았어요. 조금 더 부어 봐요'
        : hintTip
          ? `💡 ${hintTip.from + 1}번 병을 ${hintTip.to + 1}번 병에 부어요`
          : msg
            ?? (used === 0 && sel >= 0 ? stage.tip2 ?? stage.tip : null)
            ?? (used === 0 ? stage.tip : null)
            ?? (sel >= 0 ? '어느 병에 부을까요?' : `🎯 ${limits.three}번 안에 별 셋 · 부은 횟수 ${used}`);

  /** Layers each bottle shows: the source keeps its paint until the stream lands. */
  const shown = (i: number) => (anim && !anim.landed && anim.from === i && history.length > 1 ? history[history.length - 2].p.bottles[i] : p.bottles[i]);

  return (
    <LabLayout
      aspect={space.w > 0 && space.h > 0 ? space.w / space.h : 1}
      status={<span className={msg || stuck || tip === 'limit' ? 'paint-warn' : undefined}>{status}</span>}
      board={
        <div ref={boxRef} className={`paint-board${won ? ' won' : ''}${compact ? ' compact' : ''}`} role="group" aria-label="물감 병들">
          <div ref={shelfRef} className="paint-shelf" style={{ '--cw': `${cw}px`, '--ch': `${ch}px` } as CSSProperties}>
            {rowsOf(p.bottles.length, lay.rows).map((row, r) => (
              <div key={r} className="paint-row">
                {row.map((i) => {
                  const b = shown(i);
                  const complete = isComplete(b, p.cap);
                  const hintFrom = hintTip && hintTip.from === i;
                  const hintTo = hintTip && hintTip.to === i;
                  const last = fresh && cur.last && cur.last.move.to === i && (!anim || anim.landed) ? cur.last.n : 0;
                  const flying = anim && anim.from === i ? anim : null;
                  const tag = tagOf(p, i);
                  const hiddenBelow = stage.hidden ? low[i] : 0;
                  const names = b.map((c, k) => (k < hiddenBelow && !complete ? '물음표' : PAINTS[c].name)).join(' ');
                  return (
                    <button
                      key={i}
                      data-b={i}
                      className={['paint-bottle', sel === i && 'up', complete && 'full', hintFrom && 'hint-from', hintTo && 'hint-to', flying && 'flying', sel >= 0 && sel !== i && checkPour(p, sel, i) === 'ok' && 'can'].filter(Boolean).join(' ')}
                      style={{ '--i': i } as CSSProperties}
                      data-hint={hintFrom ? 'from' : hintTo ? 'to' : undefined}
                      aria-pressed={sel === i}
                      aria-label={`${i + 1}번 병${tag >= 0 ? ` (${PAINTS[tag].name} 전용)` : ''}, ${b.length ? `아래부터 ${names}` : '비었음'}${complete ? ', 다 채움' : ''}`}
                      onClick={() => tap(i)}
                    >
                      <span
                        key={`${shake && shake.i === i ? shake.k : 's'}-${flying ? flying.k : 0}`}
                        className={`paint-art${shake && shake.i === i ? ' shake' : ''}${flying ? ' pouring' : ''}`}
                        style={flying ? ({ '--dx': `${flying.dx}px`, '--dy': `${flying.dy}px`, '--rot': `${flying.rot}deg` } as CSSProperties) : undefined}
                      >
                        <BottleArt layers={b} cap={p.cap} done={complete} poured={last} pourKey={used} hiddenBelow={hiddenBelow} tag={tag} id={`${uid}-${i}`} />
                      </span>
                      <span className="paint-num" aria-hidden>{i + 1}</span>
                      {burst && burst.i === i && (
                        <span key={burst.k} className="paint-burst" aria-hidden style={{ '--c': PAINTS[burst.colour].fill } as CSSProperties}>
                          {Array.from({ length: 8 }, (_, k) => <i key={k} style={{ '--a': `${k * 45}deg` } as CSSProperties} />)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
            {anim && (
              <span
                key={anim.k}
                className="paint-stream"
                aria-hidden
                style={{ left: anim.sx, top: anim.sy, height: anim.sh, '--c': PAINTS[anim.colour].fill, '--w': `${Math.max(5, Math.round(cw * 0.09))}px` } as CSSProperties}
              />
            )}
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
          <Tool icon="↶" label="되돌리기" disabled={used === 0 || done} onClick={undo} className={stuck ? 'paint-pulse' : undefined} />
          <Tool icon="⟲" label="처음부터" disabled={used === 0 || done} onClick={reset} />
          <Tool icon={<>💡<small className="paint-cap">★2</small></>} label="힌트" disabled={done || stuck} onClick={showHint} />
        </>
      }
    />
  );
}
