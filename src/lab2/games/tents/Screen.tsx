import { type CSSProperties, type PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import './tents.css';
import { LabLayout } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { TentsStage } from './index';
import {
  EMPTY,
  GRASS,
  TENT,
  type Hint,
  type LineState,
  type Mark,
  type PlayState,
  type Puzzle,
  type Tool,
  badTents,
  colCells,
  hint as findHint,
  lineState,
  parse,
  rowCells,
  setMarks,
  solved,
  start,
  starsFor,
  tapped,
  treeMoods,
} from './model';

const TOOL_KEY = 'rail-tiles:lab2:tents:tool';
function readTool(): Tool {
  try {
    return localStorage.getItem(TOOL_KEY) === 'grass' ? 'grass' : 'tent';
  } catch {
    return 'tent';
  }
}
function saveTool(t: Tool) {
  try {
    localStorage.setItem(TOOL_KEY, t);
  } catch {
    // Not saved: the tool still works for this visit.
  }
}

/** What a hint says, in short Korean. */
function hintText(h: Hint): string {
  if (h.kind === 'wrong') {
    switch (h.why) {
      case 'touch':
        return '이 텐트는 다른 텐트와 붙었어요. 대각선도 안 돼요!';
      case 'tree':
        return '이 텐트 옆(위·아래·양옆)에 나무가 없어요!';
      case 'line':
        return '이 텐트 줄은 숫자보다 텐트가 많아요!';
      case 'spot':
        return '이 텐트는 자리가 틀렸어요. 숫자를 다시 세어 봐요';
      case 'grass':
        return '여기 ✕ 는 틀렸어요. 텐트 자리예요!';
    }
  }
  if (h.kind === 'reveal') return h.tent ? '여기는 텐트 자리예요 → ⛺' : '여기는 풀밭이에요 → ✕';
  const { rule, tent, need } = h.step;
  switch (rule) {
    case 'full':
      return '이 줄은 텐트가 다 찼어요. 숫자를 누르면 나머지가 ✕';
    case 'touch':
      return '텐트 바로 옆이에요. 붙으면 안 돼요 → ✕';
    case 'far':
      return '옆에 나무가 없어요 → ✕';
    case 'lonely':
      return '반짝이는 나무는 자리가 여기 하나뿐 → ⛺';
    case 'fill':
      return '이 줄은 빈칸이 모두 텐트 자리예요 → ⛺';
    case 'paired':
      return tent ? '옆 텐트는 다른 나무 짝이라, 이 나무는 여기뿐 → ⛺' : '옆 나무들은 벌써 짝 텐트가 있어요 → ✕';
    case 'line':
      return tent
        ? `이 줄엔 텐트 ${need}개. 붙지 않게 놓으면 여기는 꼭 텐트! → ⛺`
        : `이 줄엔 텐트 ${need}개. 여기 놓으면 나머지 자리가 모자라요 → ✕`;
  }
}

function hintCell(h: Hint): number {
  return h.kind === 'step' ? h.step.i : h.i;
}
const hintKey = (h: Hint) => (h.kind === 'step' ? `s${h.step.i}${h.step.tent}` : `${h.kind}${h.i}`);

/** The rule a board breaks right now (shown before any tip), or null. */
function problemText(bad: Map<number, string>, sad: Set<number>, lines: LineState[]): string | null {
  const why = [...bad.values()];
  if (why.includes('touch')) return '텐트끼리 붙었어요! 대각선도 안 돼요';
  if (why.includes('tree')) return '빨간 텐트 옆에 나무가 없어요!';
  if (lines.includes('over')) return '빨간 숫자 줄을 다시 세어 봐요!';
  if (sad.size) return '시무룩한 나무는 텐트 자리가 없어요!';
  return null;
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

function Tent({ friend }: { friend?: boolean }) {
  return (
    <svg className={`tents-tent${friend ? ' friend' : ''}`} viewBox="0 0 40 40" aria-hidden>
      <path d="M20 5 L20 9" stroke="#7a3d14" strokeWidth="1.6" />
      <path d="M20 5 L26 7 L20 9 Z" className="tents-flag" />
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

/** A small tuft: grass that was never a tent spot (the helper shows it from chapter 2). */
function Tuft() {
  return (
    <svg className="tents-tuft" viewBox="0 0 40 40" aria-hidden>
      <path d="M14 30 Q15 22 12 17 M20 30 Q20 20 21 14 M26 30 Q25 23 29 18" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Water() {
  return (
    <svg className="tents-water" viewBox="0 0 40 40" aria-hidden>
      <path d="M6 15 Q11 11 16 15 T26 15 T36 15 M6 26 Q11 22 16 26 T26 26 T36 26" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function Mushroom() {
  return (
    <svg className="tents-mush" viewBox="0 0 40 40" aria-hidden>
      <rect x="16" y="20" width="8" height="13" rx="3" fill="#f6ead3" />
      <path d="M6 22 Q8 7 20 7 Q32 7 34 22 Z" fill="#e4483c" />
      <circle cx="14" cy="15" r="2.4" fill="#fff" />
      <circle cx="23" cy="12" r="2" fill="#fff" />
      <circle cx="27" cy="18" r="2.2" fill="#fff" />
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

/**
 * Same look as the lab's LabTool, but a finger tap fires on pointerup. After a fast swipe on the
 * board, Chrome on Android can treat the next tap as "stop the fling" and send no click at all,
 * so the first 되돌리기 tap used to do nothing.
 */
function Tool({ icon, label, onClick, disabled, pressed }: { icon: string; label: string; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  const down = useRef(-1);
  const fired = useRef(-Infinity);
  return (
    <button
      className="lab2-tool"
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
      onPointerDown={(e) => {
        down.current = e.pointerType === 'mouse' ? -1 : e.pointerId;
      }}
      onPointerUp={(e) => {
        if (down.current !== e.pointerId) return;
        down.current = -1;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        fired.current = performance.now();
        onClick();
      }}
      onPointerCancel={() => {
        down.current = -1;
      }}
      onClick={() => {
        if (performance.now() - fired.current < 800) return; // already done on pointerup
        onClick();
      }}
    >
      <span className="lab2-tool-icon" aria-hidden>
        {icon}
      </span>
      <span className="lab2-tool-label">{label}</span>
    </button>
  );
}

const CELL_NAME: Record<Mark, string> = { 0: '빈칸', 1: '풀밭 ✕', 2: '텐트' };

/** Where a tent's rope goes (towards its tree). */
function ropeDir(p: Puzzle, tent: number, tree: number): string {
  if (tree === tent - p.cols) return 'up';
  if (tree === tent + p.cols) return 'down';
  return tree === tent - 1 ? 'left' : 'right';
}

interface Drag {
  id: number;
  start: number;
  /** The state before the first tap of this gesture. */
  base: PlayState;
  tool: Tool;
  /** What dragging paints: ✕, or empty when the first tap took a ✕ away. */
  paint: Mark;
  painted: number[];
  /** Whether this gesture already has its own undo step (a drag from fixed grass gets one on its first paint). */
  pushed: boolean;
}

export default function TentsScreen({ stage, onCleared }: LabScreenProps<TentsStage>) {
  const p = useMemo(() => parse(stage.grid, !!stage.assist), [stage.grid, stage.assist]);
  const trees = useMemo(() => p.tree.filter(Boolean).length, [p]);
  const [history, setHistory] = useState<PlayState[]>(() => [start(p)]);
  // Event handlers read the newest history from here, so fast taps never see an old board.
  const hist = useRef(history);
  const [tool, setTool] = useState<Tool>(readTool);
  const [shown, setShown] = useState<Hint | null>(null);
  const [say, setSay] = useState<{ text: string; clue?: string } | null>(null);
  const [hints, setHints] = useState(0);
  const charged = useRef(new Set<string>());
  const recent = useRef<number[]>([]);
  const [pop, setPop] = useState(-1);
  const s = history[history.length - 1];
  const done = useMemo(() => solved(p, s), [p, s]);
  const bad = useMemo(() => badTents(p, s), [p, s]);
  const moods = useMemo(() => treeMoods(p, s), [p, s]);
  const placed = s.marks.filter((m, i) => m === TENT && !p.tree[i]).length;
  const colStates = p.colClues.map((clue, c) => (done ? 'done' : lineState(p, s, colCells(p, c), clue)));
  const rowStates = p.rowClues.map((clue, r) => (done ? 'done' : lineState(p, s, rowCells(p, r), clue)));

  // Clear: let every tent light up and the animal arrive, then hand the stars to the lab.
  const reported = useRef(false);
  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    play('arrive');
    const t = window.setTimeout(() => onCleared(starsFor(hints)), Math.max(1300, trees * 90 + 1000));
    return () => window.clearTimeout(t);
  }, [done]);

  const drag = useRef<Drag | null>(null);
  const grid = useRef<HTMLDivElement>(null);

  const top = () => hist.current[hist.current.length - 1];
  const commit = (next: PlayState, replaceTop = false) => {
    const h = hist.current;
    if (next === h[h.length - 1]) return;
    const nh = replaceTop ? [...h.slice(0, -1), next] : [...h, next];
    hist.current = nh;
    setHistory(nh);
    setShown(null);
    setSay(null);
  };
  const touched = (i: number) => {
    recent.current = [i, ...recent.current.filter((j) => j !== i)].slice(0, 40);
  };

  /** One tap on a cell (pointer or keyboard). Returns the new mark, or null if nothing happened. */
  const tapCell = (i: number): Mark | null => {
    if (done || p.fixed[i]) return null;
    const cur = top();
    const m = tapped(cur.marks[i], tool);
    const next = setMarks(p, cur, [i], m);
    commit(next);
    touched(i);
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
    const base = top();
    const before = base.marks[i];
    const m = tapCell(i);
    if (m === null) {
      // A drag may also start on fixed grass: it paints ✕ on the empty cells it crosses.
      if (done || !p.fixed[i] || p.tree[i]) return;
      drag.current = { id: e.pointerId, start: i, base, tool, paint: GRASS, painted: [], pushed: false };
    } else {
      // Dragging paints ✕ over empty cells with either tool (or wipes ✕ if the first tap took one away).
      const paint = tool === 'grass' && m === EMPTY && before === GRASS ? EMPTY : GRASS;
      drag.current = { id: e.pointerId, start: i, base, tool, paint, painted: [], pushed: true };
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events may have no active pointer.
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || done) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i === null || i === d.start || p.fixed[i] || d.painted.includes(i)) return;
    if (d.base.marks[i] !== (d.paint === GRASS ? EMPTY : GRASS)) return;
    d.painted.push(i);
    touched(i);
    // The whole gesture is one step: rebuild it from the state before the first tap.
    let first: number[];
    if (d.tool === 'grass') first = [d.start];
    else first = d.base.marks[d.start] === EMPTY ? [d.start] : [];
    let next = setMarks(p, d.base, [...first, ...d.painted], d.paint);
    if (d.tool === 'tent' && !first.length) next = setMarks(p, next, [d.start], d.base.marks[d.start]);
    commit(next, d.pushed);
    d.pushed = true;
    play(d.paint === GRASS ? 'rotate' : 'erase');
  };

  const endDrag = () => {
    drag.current = null;
  };

  const fillLine = (cells: number[], clue: number, key: string) => {
    if (done) return;
    const cur = top();
    const st = lineState(p, cur, cells, clue);
    if (st === 'full') {
      play('swish');
      commit(setMarks(p, cur, cells.filter((i) => cur.marks[i] === EMPTY), GRASS));
      return;
    }
    if (st === 'done') return;
    play('deny');
    const tents = cells.filter((i) => cur.marks[i] === TENT && !p.tree[i]).length;
    setShown(null);
    setSay({
      clue: key,
      text: st === 'over' ? (tents > clue ? '이 줄은 텐트가 너무 많아요!' : '이 줄은 텐트 자리가 모자라요!') : `아직 텐트 ${clue - tents}개가 더 있어야 해요`,
    });
  };

  const askHint = () => {
    if (done) return;
    const h = findHint(p, top(), recent.current);
    if (!h) return;
    play('pickup');
    setSay(null);
    setShown(h);
    // Pointing at a mistake is free, and so is seeing the same hint again.
    if (h.kind === 'wrong' || charged.current.has(hintKey(h))) return;
    charged.current.add(hintKey(h));
    setHints((n) => n + 1);
  };

  const undo = () => {
    const h = hist.current;
    if (h.length < 2) return;
    drag.current = null;
    play('erase');
    hist.current = h.slice(0, -1);
    setHistory(hist.current);
    setShown(null);
    setSay(null);
  };
  const reset = () => {
    drag.current = null;
    play('erase');
    hist.current = [start(p)];
    setHistory(hist.current);
    setShown(null);
    setSay(null);
    // A fresh start is a fresh try: hints so far no longer count.
    charged.current.clear();
    recent.current = [];
    setHints(0);
  };
  const pickTool = (t: Tool) => {
    if (t === tool) return;
    setTool(t);
    saveTool(t);
    play('rotate');
  };

  const hi = shown ? hintCell(shown) : -1;
  const hiStep = shown?.kind === 'step' ? shown.step : undefined;
  const hiLine = hiStep?.line;
  const cands = new Set(hiStep?.cands ?? []);
  const hiTree = hiStep?.tree ?? -1;
  // Stage 1 points at the answer; stage 2 points at the 0 numbers.
  const guideCells = stage.guide === 'answer' && !done ? new Set(p.answer.map((a, i) => (a && s.marks[i] !== TENT ? i : -1)).filter((i) => i >= 0)) : null;
  const guideZero = stage.guide === 'zero' && !done;

  const problem = done ? null : problemText(bad, moods.sad, [...colStates, ...rowStates]);
  const tip = stage.guide === 'answer' && tool === 'grass' ? '아래 ⛺ 텐트를 고르고, 반짝이는 칸을 눌러요' : stage.tip;
  const status = done
    ? `캠핑 준비 끝! ${stage.animal ?? '🐿️'} 친구가 놀러 왔어요`
    : shown
      ? hintText(shown)
      : (say?.text ?? problem ?? tip ?? `나무 ${trees}그루에 텐트 하나씩`);
  const tone = shown ? (shown.kind === 'wrong' ? ' wrong' : ' hint') : say || problem ? ' wrong' : '';

  let lightIdx = 0;
  const aspect = (p.cols + 0.7) / (p.rows + 0.7);
  const clueClass = (st: string, hiMe: boolean, key: string, zero: boolean) =>
    ['tents-clue', st, hiMe ? 'hi' : '', say?.clue === key ? 'nope' : '', zero && st !== 'done' ? 'guide' : ''].filter(Boolean).join(' ');
  return (
    <LabLayout
      aspect={aspect}
      status={
        <span className="tents-status">
          <span className="tents-left" aria-label={`남은 텐트 ${Math.max(0, trees - placed)}개`}>
            <span aria-hidden>⛺</span>
            <b>{Math.max(0, trees - placed)}</b>
          </span>
          <span className={`tents-say${tone}`}>{status}</span>
        </span>
      }
      board={
        <div
          className={`tents-board theme-${stage.theme ?? 'meadow'}${done ? ' clear' : ''}`}
          style={{ '--cols': p.cols, '--rows': p.rows } as CSSProperties}
        >
          {p.colClues.map((clue, c) => (
            <button
              key={`c${c}`}
              className={`${clueClass(colStates[c], hiLine?.kind === 'col' && hiLine.index === c, `c${c}`, guideZero && clue === 0)} top`}
              style={{ gridColumn: c + 2, gridRow: 1 }}
              onClick={() => fillLine(colCells(p, c), clue, `c${c}`)}
              aria-label={`${c + 1}번째 세로줄 텐트 ${clue}개`}
            >
              {clue}
            </button>
          ))}
          {p.rowClues.map((clue, r) => (
            <button
              key={`r${r}`}
              className={`${clueClass(rowStates[r], hiLine?.kind === 'row' && hiLine.index === r, `r${r}`, guideZero && clue === 0)} left`}
              style={{ gridColumn: 1, gridRow: r + 2 }}
              onClick={() => fillLine(rowCells(p, r), clue, `r${r}`)}
              aria-label={`${r + 1}번째 가로줄 텐트 ${clue}개`}
            >
              {clue}
            </button>
          ))}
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
              const kind = isTree ? 'tree' : p.water[i] ? 'water' : p.rock[i] ? 'mush' : p.given[i] ? 'tent friend' : p.fixed[i] ? 'meadow' : m === TENT ? 'tent' : m === GRASS ? (s.auto[i] ? 'grass auto' : 'grass') : '';
              const pair = moods.pairs.get(i);
              const cls = [
                'tents-cell',
                (r + c) % 2 ? 'odd' : '',
                kind,
                bad.has(i) ? 'bad' : '',
                i === hi ? (shown?.kind === 'wrong' ? 'hint wrong' : 'hint') : cands.has(i) ? 'cand' : '',
                i === hiTree ? 'hint-tree' : '',
                guideCells?.has(i) ? 'guide' : '',
                i === pop && m === TENT ? 'pop' : '',
                pair !== undefined ? `rope rope-${ropeDir(p, i, pair)}` : '',
              ]
                .filter(Boolean)
                .join(' ');
              const delay = done && m === TENT && !isTree ? lightIdx++ * 90 : 0;
              const mood = moods.happy.has(i) ? 'happy' : moods.sad.has(i) ? 'sad' : 'wait';
              const name = isTree ? '나무' : p.water[i] ? '시냇물' : p.rock[i] ? '버섯' : p.given[i] ? '친구 텐트' : p.fixed[i] ? '풀밭' : CELL_NAME[m];
              return (
                <button
                  key={i}
                  data-i={i}
                  className={cls}
                  style={delay ? ({ '--d': `${delay}ms` } as CSSProperties) : undefined}
                  aria-label={`${r + 1}줄 ${c + 1}번째 칸, ${name}`}
                  aria-disabled={p.fixed[i] || done || undefined}
                  onClick={(e) => {
                    if (e.detail === 0) tapCell(i); // keyboard only; pointers use pointerdown
                  }}
                >
                  {isTree ? (
                    <Tree mood={done ? 'happy' : mood} />
                  ) : p.water[i] ? (
                    <Water />
                  ) : p.rock[i] ? (
                    <Mushroom />
                  ) : m === TENT ? (
                    <Tent friend={p.given[i]} />
                  ) : p.fixed[i] ? (
                    done ? <Flower hue={(i * 67) % 360} /> : <Tuft />
                  ) : m === GRASS ? (
                    <GrassMark />
                  ) : done ? (
                    <Flower hue={(i * 67) % 360} />
                  ) : null}
                </button>
              );
            })}
          </div>
          {done && (
            <div className="tents-sky" aria-hidden>
              {Array.from({ length: 10 }, (_, k) => (
                <i key={k} style={{ '--x': `${(k * 37) % 100}%`, '--y': `${(k * 53) % 90}%`, '--d': `${k * 120}ms` } as CSSProperties} />
              ))}
              <b className="tents-animal" style={{ '--d': `${trees * 90 + 200}ms` } as CSSProperties}>
                {stage.animal ?? '🐿️'}
              </b>
            </div>
          )}
        </div>
      }
      controls={
        <>
          <span className="tents-tools" role="group" aria-label="도구">
            <Tool icon="⛺" label="텐트" pressed={tool === 'tent'} disabled={done} onClick={() => pickTool('tent')} />
            <Tool icon="✕" label="풀밭" pressed={tool === 'grass'} disabled={done} onClick={() => pickTool('grass')} />
          </span>
          <Tool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <Tool icon="⟲" label="처음부터" disabled={history.length < 2 || done} onClick={reset} />
          <Tool icon="💡" label="힌트" disabled={done} onClick={askHint} />
        </>
      }
    />
  );
}
