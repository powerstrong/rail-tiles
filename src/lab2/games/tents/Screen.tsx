import { type CSSProperties, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './tents.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { TentsStage } from './index';
import {
  EMPTY,
  GRASS,
  TENT,
  type Hint,
  type Mark,
  type PlayState,
  type TapOrder,
  badTents,
  colCells,
  cycled,
  hint as findHint,
  lineState,
  parse,
  rowCells,
  setMarks,
  solved,
  start,
  starsFor,
  treeMoods,
} from './model';

const ORDER_KEY = 'rail-tiles:lab2:tents:order';
function readOrder(): TapOrder {
  try {
    return localStorage.getItem(ORDER_KEY) === 'tent-first' ? 'tent-first' : 'grass-first';
  } catch {
    return 'grass-first';
  }
}
function saveOrder(o: TapOrder) {
  try {
    localStorage.setItem(ORDER_KEY, o);
  } catch {
    // Not saved: the toggle still works for this visit.
  }
}

/** What a hint says, in short Korean. */
function hintText(h: Hint): string {
  if (h.kind === 'wrong') return '이 칸이 이상해요. 다시 볼까요?';
  if (h.kind === 'reveal') return h.tent ? '여기는 텐트 자리예요 → ⛺' : '여기는 풀밭이에요 → ✕';
  const { rule, tent } = h.step;
  switch (rule) {
    case 'full':
      return '이 줄은 텐트가 다 찼어요 → ✕';
    case 'touch':
      return '텐트 바로 옆이에요. 붙으면 안 돼요 → ✕';
    case 'far':
      return '옆에 나무가 없어요 → ✕';
    case 'lonely':
      return '이 나무는 여기밖에 자리가 없어요 → ⛺';
    case 'fill':
      return '이 줄은 남은 칸이 모두 텐트예요 → ⛺';
    case 'paired':
      return tent ? '이 나무의 남은 자리는 여기뿐이에요 → ⛺' : '옆 나무들은 벌써 짝 텐트가 있어요 → ✕';
    case 'line':
      return tent ? '이 줄을 세어 보면 여기엔 꼭 텐트! → ⛺' : '이 줄을 세어 보면 여기는 안 돼요 → ✕';
  }
}

function hintCell(h: Hint): number {
  return h.kind === 'step' ? h.step.i : h.i;
}

function Tree({ mood }: { mood: 'happy' | 'sad' | 'wait' }) {
  return (
    <svg className={`tents-tree ${mood}`} viewBox="0 0 40 40" aria-hidden>
      <rect x="17" y="26" width="6" height="11" rx="2" fill="#8a5a33" />
      <circle cx="13" cy="20" r="9" className="tents-leaf2" />
      <circle cx="27" cy="20" r="9" className="tents-leaf2" />
      <circle cx="20" cy="13" r="11" className="tents-leaf" />
      <circle cx="16" cy="16" r="1.6" fill="#1d3b22" />
      <circle cx="24" cy="16" r="1.6" fill="#1d3b22" />
      {mood === 'happy' ? (
        <path d="M16 20 Q20 24 24 20" stroke="#1d3b22" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      ) : mood === 'sad' ? (
        <path d="M16 22 Q20 19 24 22" stroke="#1d3b22" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M17.5 21 H22.5" stroke="#1d3b22" strokeWidth="1.6" strokeLinecap="round" />
      )}
      {mood === 'happy' && (
        <>
          <circle cx="12.5" cy="19" r="1.6" fill="#ff9aa8" opacity="0.8" />
          <circle cx="27.5" cy="19" r="1.6" fill="#ff9aa8" opacity="0.8" />
        </>
      )}
    </svg>
  );
}

function Tent() {
  return (
    <svg className="tents-tent" viewBox="0 0 40 40" aria-hidden>
      <path d="M20 5 L20 9" stroke="#7a3d14" strokeWidth="1.6" />
      <path d="M20 5 L26 7 L20 9 Z" fill="#ffd34d" />
      <path d="M20 8 L36 34 H4 Z" className="tents-cloth" />
      <path d="M20 8 L36 34 H24 Z" className="tents-cloth2" />
      <path d="M20 16 L25 34 H15 Z" className="tents-door" />
      <path d="M3 34.5 H37" stroke="#7a3d14" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function GrassMark() {
  return (
    <svg className="tents-x" viewBox="0 0 40 40" aria-hidden>
      <path d="M13 13 L27 27 M27 13 L13 27" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

function Flower({ hue }: { hue: number }) {
  return (
    <svg className="tents-flower" viewBox="0 0 40 40" aria-hidden style={{ '--hue': hue } as CSSProperties}>
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={20 + 5 * Math.cos((a * Math.PI) / 180)} cy={20 + 5 * Math.sin((a * Math.PI) / 180)} r="4" />
      ))}
      <circle cx="20" cy="20" r="3" fill="#ffd34d" />
    </svg>
  );
}

const CELL_NAME: Record<Mark, string> = { 0: '빈칸', 1: '풀밭 ✕', 2: '텐트' };

export default function TentsScreen({ stage, onCleared }: LabScreenProps<TentsStage>) {
  const p = useMemo(() => parse(stage.grid), [stage.grid]);
  const trees = useMemo(() => p.tree.filter(Boolean).length, [p]);
  const [history, setHistory] = useState<PlayState[]>(() => [start(p)]);
  const [order, setOrder] = useState<TapOrder>(readOrder);
  const [shown, setShown] = useState<Hint | null>(null);
  const [hints, setHints] = useState(0);
  const [pop, setPop] = useState(-1);
  const s = history[history.length - 1];
  const done = useMemo(() => solved(p, s), [p, s]);
  const bad = useMemo(() => badTents(p, s), [p, s]);
  const moods = useMemo(() => treeMoods(p, s), [p, s]);
  const placed = s.marks.filter((m) => m === TENT).length;

  // Clear: let the camp light up, then hand the stars to the lab.
  const reported = useRef(false);
  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    play('arrive');
    const t = window.setTimeout(() => onCleared(starsFor(hints)), 1100);
    return () => window.clearTimeout(t);
  }, [done]);

  const drag = useRef<{ paint: Mark | null; id: number } | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const commit = (next: PlayState, replaceTop: boolean) => {
    setHistory((h) => (replaceTop ? [...h.slice(0, -1), next] : [...h, next]));
    setShown(null);
  };

  /** One tap on a cell (pointer or keyboard). Returns the new mark. */
  const tapCell = (i: number): Mark | null => {
    if (done || p.tree[i]) return null;
    const m = cycled(s.marks[i], order);
    const next = setMarks(p, s, [i], m);
    commit(next, false);
    if (m === TENT) {
      setPop(i);
      play(badTents(p, next).has(i) ? 'deny' : 'place');
    } else play(m === GRASS ? 'rotate' : 'erase');
    return m;
  };

  const cellAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-i]');
    return el && grid.current?.contains(el) ? Number(el.dataset.i) : null;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const i = cellAt(e.clientX, e.clientY);
    if (i === null) return;
    e.preventDefault();
    const before = s.marks[i];
    const m = tapCell(i);
    if (m === null) return;
    // Dragging paints ✕ over empty cells (or wipes ✕ marks if the first tap cleared one).
    const paint = m === GRASS ? GRASS : m === EMPTY && before === GRASS ? EMPTY : null;
    drag.current = { paint, id: e.pointerId };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events may have no active pointer.
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || d.paint === null || done) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || p.tree[i]) return;
    const from = d.paint === GRASS ? EMPTY : GRASS;
    setHistory((h) => {
      const top = h[h.length - 1];
      if (top.marks[i] !== from) return h;
      play(d.paint === GRASS ? 'rotate' : 'erase');
      return [...h.slice(0, -1), setMarks(p, top, [i], d.paint as Mark)];
    });
    setShown(null);
  };

  const endDrag = () => {
    drag.current = null;
  };

  const fillLine = (cells: number[], clue: number) => {
    if (done) return;
    if (lineState(p, s, cells, clue) !== 'full') {
      play('deny');
      return;
    }
    const empties = cells.filter((i) => !p.tree[i] && s.marks[i] === EMPTY);
    if (!empties.length) return;
    play('swish');
    commit(setMarks(p, s, empties, GRASS), false);
  };

  const askHint = () => {
    if (done) return;
    const h = findHint(p, s);
    if (!h) return;
    if (shown && hintCell(shown) === hintCell(h)) return; // the same hint again is free
    setShown(h);
    setHints((n) => n + 1);
    play('pickup');
  };

  const undo = () => {
    if (history.length < 2) return;
    play('erase');
    setHistory((h) => h.slice(0, -1));
    setShown(null);
  };
  const reset = () => {
    play('erase');
    setHistory([start(p)]);
    setShown(null);
  };
  const toggleOrder = () => {
    const o: TapOrder = order === 'grass-first' ? 'tent-first' : 'grass-first';
    setOrder(o);
    saveOrder(o);
    play('rotate');
  };

  const hi = shown ? hintCell(shown) : -1;
  const hiLine = shown?.kind === 'step' ? shown.step.line : undefined;
  const status = done
    ? '캠핑 준비 끝! 모두 행복해요 🌙'
    : shown
      ? hintText(shown)
      : stage.tip ?? (bad.size ? '텐트끼리 붙었거나, 옆에 나무가 없어요!' : `나무 ${trees}그루에 텐트 하나씩`);

  // Order in which tents light up on clear (top-left first).
  let lightIdx = 0;
  const aspect = (p.cols + 0.7) / (p.rows + 0.7);
  return (
    <LabLayout
      aspect={aspect}
      status={<span className={shown ? (shown.kind === 'wrong' ? 'tents-say wrong' : 'tents-say hint') : 'tents-say'}>{status}</span>}
      board={
        <div
          className={`tents-board${done ? ' clear' : ''}`}
          style={{ '--cols': p.cols, '--rows': p.rows } as CSSProperties}
        >
          <div className="tents-corner" aria-label={`남은 텐트 ${trees - placed}개`}>
            <span aria-hidden>⛺</span>
            <b>{Math.max(0, trees - placed)}</b>
          </div>
          {p.colClues.map((clue, c) => {
            const st = done ? 'done' : lineState(p, s, colCells(p, c), clue);
            return (
              <button
                key={`c${c}`}
                className={`tents-clue top ${st}${hiLine?.kind === 'col' && hiLine.index === c ? ' hi' : ''}`}
                style={{ gridColumn: c + 2, gridRow: 1 }}
                onClick={() => fillLine(colCells(p, c), clue)}
                aria-label={`${c + 1}번째 세로줄 텐트 ${clue}개`}
              >
                {clue}
              </button>
            );
          })}
          {p.rowClues.map((clue, r) => {
            const st = done ? 'done' : lineState(p, s, rowCells(p, r), clue);
            return (
              <button
                key={`r${r}`}
                className={`tents-clue left ${st}${hiLine?.kind === 'row' && hiLine.index === r ? ' hi' : ''}`}
                style={{ gridColumn: 1, gridRow: r + 2 }}
                onClick={() => fillLine(rowCells(p, r), clue)}
                aria-label={`${r + 1}번째 가로줄 텐트 ${clue}개`}
              >
                {clue}
              </button>
            );
          })}
          <div
            ref={grid}
            className="tents-grid"
            role="group"
            aria-label="캠핑장"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
          >
            {s.marks.map((m, i) => {
              const r = Math.floor(i / p.cols);
              const c = i % p.cols;
              const isTree = p.tree[i];
              const cls = [
                'tents-cell',
                (r + c) % 2 ? 'odd' : '',
                isTree ? 'tree' : m === TENT ? 'tent' : m === GRASS ? 'grass' : '',
                bad.has(i) ? 'bad' : '',
                i === hi ? (shown?.kind === 'wrong' ? 'hint wrong' : 'hint') : '',
                i === pop && m === TENT ? 'pop' : '',
              ]
                .filter(Boolean)
                .join(' ');
              const delay = done && m === TENT && !isTree ? lightIdx++ * 90 : 0;
              const mood = moods.happy.has(i) ? 'happy' : moods.sad.has(i) ? 'sad' : 'wait';
              return (
                <button
                  key={i}
                  data-i={i}
                  className={cls}
                  style={delay ? ({ '--d': `${delay}ms` } as CSSProperties) : undefined}
                  aria-label={`${r + 1}줄 ${c + 1}번째 칸, ${isTree ? '나무' : CELL_NAME[m]}`}
                  aria-disabled={isTree || done || undefined}
                  onClick={(e) => {
                    if (e.detail === 0) tapCell(i); // keyboard only; pointers use pointerdown
                  }}
                >
                  {isTree ? <Tree mood={done ? 'happy' : mood} /> : m === TENT ? <Tent /> : m === GRASS ? <GrassMark /> : done ? <Flower hue={(i * 67) % 360} /> : null}
                </button>
              );
            })}
          </div>
          {done && (
            <div className="tents-sky" aria-hidden>
              {Array.from({ length: 10 }, (_, k) => (
                <i key={k} style={{ '--x': `${(k * 37) % 100}%`, '--y': `${(k * 53) % 90}%`, '--d': `${k * 120}ms` } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={history.length < 2 || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={askHint} />
          <LabTool
            icon={order === 'grass-first' ? '✕⛺' : '⛺✕'}
            label={order === 'grass-first' ? '✕ 먼저' : '⛺ 먼저'}
            pressed={order === 'tent-first'}
            disabled={done}
            onClick={toggleOrder}
          />
        </>
      }
    />
  );
}
