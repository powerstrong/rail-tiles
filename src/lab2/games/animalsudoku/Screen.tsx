import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import { ANIMALS, AnimalFace } from './art';
import type { AnimalSudokuStage } from './index';
import { type Hint, boxOf, colOf, conflicts, hintFor, isSolved, parseGrid, place, rowOf, shapeOf, solve, starsFor, toggleMark } from './model';
import './animalsudoku.css';

interface Snap {
  grid: number[];
  marks: number[];
}

/**
 * Board = square grid + animal palette. Phones and wide screens: the palette is a row under the
 * grid (0.2 of the width). Short screens (Flip cover): the palette is a column beside the grid,
 * one column for 4 animals, two columns for 6, so the grid can use the whole height.
 */
const SHORT = '(max-height: 480px)';
const aspectFor = (side: boolean, n: number) => (side ? (n === 4 ? 1.24 : 1.42) : 1 / 1.22);

function useShortScreen() {
  const [short, setShort] = useState(() => typeof window !== 'undefined' && window.matchMedia(SHORT).matches);
  useEffect(() => {
    const mq = window.matchMedia(SHORT);
    const on = () => setShort(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return short;
}

export default function AnimalSudokuScreen({ stage, onCleared }: LabScreenProps<AnimalSudokuStage>) {
  const shape = useMemo(() => shapeOf(stage.n), [stage.n]);
  const start = useMemo(() => parseGrid(stage.puzzle), [stage.puzzle]);
  const answer = useMemo(() => solve(shape, start)!, [shape, start]);
  const givens = useMemo(() => start.map((v) => v >= 0), [start]);
  const [history, setHistory] = useState<Snap[]>(() => [{ grid: start, marks: start.map(() => 0) }]);
  const [pick, setPick] = useState(0);
  const [pencil, setPencil] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [hint, setHint] = useState<Hint | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pop, setPop] = useState(-1);
  const [shake, setShake] = useState(0);
  const [won, setWon] = useState(false);
  const reported = useRef(false);
  const side = useShortScreen();

  const snap = history[history.length - 1];
  const grid = snap.grid;
  const bad = useMemo(() => conflicts(shape, grid), [shape, grid]);
  const done = isSolved(shape, grid);
  const empty = grid.filter((v) => v < 0).length;
  const counts = useMemo(() => {
    const c = Array(stage.n).fill(0);
    grid.forEach((v, i) => v >= 0 && !bad.has(i) && c[v]++);
    return c as number[];
  }, [grid, bad, stage.n]);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    play('arrive');
    setWon(true);
    setHint(null);
    // Let the friends hop first, then the lab shows the clear card.
    const t = setTimeout(() => onCleared(starsFor({ mistakes, hints })), 750);
    return () => {
      clearTimeout(t);
      reported.current = false; // StrictMode re-runs the effect: report again then
    };
  }, [done]);

  const name = (a: number) => ANIMALS[stage.animals[a]].name;
  /** 이/가 after the animal name (펭귄이, 고양이가). */
  const nameGa = (a: number) => {
    const n = name(a);
    const code = n.charCodeAt(n.length - 1) - 0xac00;
    return n + (code >= 0 && code % 28 ? '이' : '가');
  };

  const press = (i: number) => {
    if (done) return;
    setHint(null);
    if (givens[i]) {
      setPick(grid[i]);
      setMsg(`${name(grid[i])} 고름`);
      play('pickup');
      return;
    }
    const cur = { shape, givens, grid, marks: snap.marks, mistakes: 0, hints: 0 };
    if (pencil) {
      if (grid[i] >= 0) {
        play('deny');
        setMsg('연필은 빈 칸에만 써요');
        return;
      }
      const next = toggleMark(cur, i, pick);
      play('rotate');
      setMsg(null);
      setHistory((h) => [...h, { grid: next.grid, marks: next.marks }]);
      return;
    }
    const next = place(cur, i, pick, answer);
    if (next.grid[i] < 0) {
      play('erase');
      setMsg(null);
    } else {
      setMistakes((m) => m + next.mistakes);
      const clash = conflicts(shape, next.grid).has(i);
      if (clash) {
        play('deny');
        setShake((k) => k + 1);
        setMsg(`앗, ${nameGa(pick)} 겹쳐요!`);
      } else {
        play('place');
        setMsg(null);
      }
      setPop(i);
    }
    setHistory((h) => [...h, { grid: next.grid, marks: next.marks }]);
  };

  const showHint = () => {
    const h = hintFor({ shape, givens, grid, marks: snap.marks, mistakes: 0, hints: 0 }, answer);
    if (!h) return;
    play('pop');
    setHints((k) => k + 1);
    setHint(h);
    if (h.type === 'wrong') {
      setPick(grid[h.cell]);
      setMsg('반짝이는 칸을 다시 봐요');
    } else {
      setPick(h.step.animal);
      const u = h.step.unit;
      const where = !u ? '이 칸에 올 수 있는 친구는 하나뿐' : u.kind === 'row' ? '이 가로줄' : u.kind === 'col' ? '이 세로줄' : '이 방';
      setMsg(u ? `${where}에 ${nameGa(h.step.animal)} 갈 곳은 여기뿐!` : `${where}: ${name(h.step.animal)}`);
    }
  };

  const undo = () => {
    setHint(null);
    setMsg(null);
    play('erase');
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  };
  const reset = () => {
    setHint(null);
    setMsg(null);
    play('erase');
    setHistory((h) => [h[0]]);
  };

  const hintCell = hint ? (hint.type === 'wrong' ? hint.cell : hint.step.cell) : -1;
  const unitCells = new Set(hint?.type === 'step' && hint.step.unit ? hint.step.unit.cells : []);
  const started = history.length > 1;
  const status = won
    ? '모두 찾았어요! 🎉'
    : msg ?? (!started && stage.tip ? stage.tip : `빈 칸 ${empty}개${pencil ? ' · ✏️ 연필' : ''}`);

  const boxesAcross = stage.n / shape.bc;
  const boxCells: number[][] = Array.from({ length: stage.n }, () => []);
  for (let i = 0; i < grid.length; i++) boxCells[boxOf(shape, i)].push(i);

  const cell = (i: number) => {
    const v = grid[i];
    const r = rowOf(shape, i);
    const c = colOf(shape, i);
    const cls = ['asd-cell'];
    if (givens[i]) cls.push('given');
    if (bad.has(i)) cls.push('bad');
    if (v >= 0 && v === pick && !won) cls.push('same');
    if (i === hintCell) cls.push(hint?.type === 'wrong' ? 'hint-wrong' : 'hint');
    if (unitCells.has(i)) cls.push('unit');
    const label = `${r + 1}줄 ${c + 1}번째 칸, ${v >= 0 ? name(v) : '빈 칸'}${givens[i] ? ' (처음부터)' : ''}`;
    return (
      <button
        key={i}
        data-i={i}
        className={cls.join(' ')}
        style={{ '--d': `${(r + c) * 45}ms` } as CSSProperties}
        onClick={() => press(i)}
        aria-label={label}
      >
        {v >= 0 ? (
          <AnimalFace key={`${v}-${i === pop ? history.length : 0}-${bad.has(i) ? shake : 0}`} art={stage.animals[v]} className={`asd-face${i === pop ? ' pop' : ''}`} />
        ) : i === hintCell && hint?.type === 'step' ? (
          <AnimalFace art={stage.animals[hint.step.animal]} className="asd-face ghost" />
        ) : snap.marks[i] ? (
          <span className={`asd-marks n${stage.n}`} aria-hidden>
            {Array.from({ length: stage.n }, (_, a) => (
              <span key={a}>{snap.marks[i] & (1 << a) ? <AnimalFace art={stage.animals[a]} /> : null}</span>
            ))}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <LabLayout
      aspect={aspectFor(side, stage.n)}
      status={status}
      board={
        <div className={`asd-root n${stage.n}${side ? ' side' : ''}${won ? ' won' : ''}`}>
          <div className="asd-grid" style={{ '--bx': boxesAcross, '--by': stage.n / shape.br, '--bc': shape.bc, '--br': shape.br } as CSSProperties} role="group" aria-label="동물 스도쿠 판">
            {boxCells.map((cells, b) => (
              <div key={b} className={`asd-box${(Math.floor(b / boxesAcross) + (b % boxesAcross)) % 2 ? ' alt' : ''}`}>
                {cells.map(cell)}
              </div>
            ))}
          </div>
          <div className="asd-palette" role="group" aria-label="동물 고르기">
            {stage.animals.map((art, a) => (
              <button
                key={a}
                className={`asd-pick${pick === a ? ' on' : ''}${counts[a] >= stage.n ? ' full' : ''}`}
                aria-pressed={pick === a}
                aria-label={`${ANIMALS[art].name} 고르기`}
                onClick={() => {
                  setPick(a);
                  setMsg(null);
                  play('pickup');
                }}
              >
                <AnimalFace art={art} />
                {counts[a] >= stage.n ? <span className="asd-check" aria-hidden>✓</span> : null}
              </button>
            ))}
          </div>
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={!started || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={!started || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
          <LabTool icon="✏️" label="연필" pressed={pencil} disabled={done} onClick={() => {
            setPencil((p) => !p);
            setMsg(pencil ? '연필 끔' : '연필: 작은 그림으로 메모해요');
            play('swish');
          }} />
        </>
      }
    />
  );
}
