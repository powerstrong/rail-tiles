import { type CSSProperties, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import { ANIMALS, AnimalFace } from './art';
import type { AnimalSudokuStage } from './index';
import { type Hint, type Shape, colOf, completedUnits, conflicts, hintFor, isFull, isSolved, makeShape, parseGrid, place, rowOf, solve, starsFor, toggleMark, units, whyHidden } from './model';
import { type Plan, planLayout } from './layout';
import './animalsudoku.css';

interface Snap {
  grid: number[];
  marks: number[];
}

const SHORT = '(max-height: 480px)';
const ROOM_COLORS = 4;

/** Greedy colouring so touching rooms never share a colour (rectangles end up as a checkerboard). */
function roomColors(s: Shape): number[] {
  const touch = Array.from({ length: s.n }, () => new Set<number>());
  for (let i = 0; i < s.n * s.n; i++) {
    const right = i % s.n < s.n - 1 ? i + 1 : -1;
    const down = i + s.n < s.n * s.n ? i + s.n : -1;
    for (const j of [right, down]) {
      if (j >= 0 && s.room[j] !== s.room[i]) {
        touch[s.room[i]].add(s.room[j]);
        touch[s.room[j]].add(s.room[i]);
      }
    }
  }
  const color: number[] = [];
  for (let r = 0; r < s.n; r++) {
    let c = 0;
    while ([...touch[r]].some((o) => o < r && color[o] === c)) c++;
    color[r] = c % ROOM_COLORS;
  }
  return color;
}

/** Measures the lab's board area so the grid + palette block can take the best shape for it. */
function usePlan(n: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  useLayoutEffect(() => {
    const area = ref.current?.closest('.lab2-board') as HTMLElement | null;
    if (!area) return;
    const fit = () => {
      const r = area.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      const next = planLayout(r.width, r.height, n, window.matchMedia(SHORT).matches);
      setPlan((p) => (p && p.key === next.key ? p : next));
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(fit);
    ro.observe(area);
    return () => ro.disconnect();
  }, [n]);
  return { ref, plan };
}

export default function AnimalSudokuScreen({ stage, onCleared }: LabScreenProps<AnimalSudokuStage>) {
  const shape = useMemo(() => makeShape({ n: stage.n, tall: stage.tall, rooms: stage.rooms, diag: stage.diag }), [stage]);
  const start = useMemo(() => parseGrid(stage.puzzle), [stage.puzzle]);
  const answer = useMemo(() => solve(shape, start)!, [shape, start]);
  const givens = useMemo(() => start.map((v) => v >= 0), [start]);
  const colors = useMemo(() => roomColors(shape), [shape]);
  const [history, setHistory] = useState<Snap[]>(() => [{ grid: start, marks: start.map(() => 0) }]);
  const [pick, setPick] = useState(0);
  const [pencil, setPencil] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  /** Cells whose hint was already counted: showing the same hint again is free. */
  const paid = useRef(new Set<number>());
  const [hint, setHint] = useState<Hint | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pop, setPop] = useState(-1);
  const [shake, setShake] = useState(0);
  const [spark, setSpark] = useState<{ cells: Set<number>; key: number }>({ cells: new Set(), key: 0 });
  const [armReset, setArmReset] = useState(false);
  const [won, setWon] = useState(false);
  const reported = useRef(false);
  const { ref, plan } = usePlan(stage.n);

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
  const cellPx = plan ? plan.g / stage.n : 50;
  // Pencil marks need room: on tiny cells (Flip cover 6×6) the pencil is left out.
  const pencilOk = cellPx >= 38;

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    play('arrive');
    setWon(true);
    setHint(null);
    // Let the friends hop first, then the lab shows the clear card.
    const t = setTimeout(() => onCleared(starsFor({ mistakes, hints })), stage.sticker !== undefined ? 1400 : 750);
    return () => {
      clearTimeout(t);
      reported.current = false; // StrictMode re-runs the effect: report again then
    };
  }, [done]);

  useEffect(() => {
    if (!pencilOk && pencil) setPencil(false);
  }, [pencilOk, pencil]);

  const name = (a: number) => ANIMALS[stage.animals[a]].name;
  const batchim = (a: number) => {
    const n = name(a);
    const code = n.charCodeAt(n.length - 1) - 0xac00;
    return code >= 0 && code % 28 !== 0;
  };
  /** 이/가 after the animal name (펭귄이, 고양이가). */
  const nameGa = (a: number) => name(a) + (batchim(a) ? '이' : '가');
  /** 은/는 after the animal name. */
  const nameNun = (a: number) => name(a) + (batchim(a) ? '은' : '는');
  const unitName = (k: string) => (k === 'row' ? '가로줄' : k === 'col' ? '세로줄' : k === 'diag' ? '대각선' : '방');

  const choose = (a: number) => {
    setPick(a);
    setArmReset(false);
    play('pickup');
  };

  const press = (i: number) => {
    if (done) return;
    setHint(null);
    setArmReset(false);
    if (givens[i]) {
      choose(grid[i]);
      setMsg(`${name(grid[i])} 고름`);
      return;
    }
    const cur = { shape, givens, grid, marks: snap.marks, mistakes: 0, hints: 0 };
    if (pencil) {
      if (grid[i] >= 0) {
        play('deny');
        setMsg('연필은 빈칸에만 써요');
        return;
      }
      const next = toggleMark(cur, i, pick);
      play('rotate');
      setMsg(null);
      setHistory((h) => [...h, { grid: next.grid, marks: next.marks }]);
      return;
    }
    // Own animal with another friend picked: pick it first, a second tap takes it out.
    if (grid[i] >= 0 && grid[i] !== pick) {
      choose(grid[i]);
      setMsg(`한 번 더 누르면 ${nameGa(grid[i])} 빠져요`);
      return;
    }
    const next = place(cur, i, pick);
    if (next.grid[i] < 0) {
      play('erase');
      setMsg(null);
    } else {
      setMistakes((m) => m + next.mistakes);
      if (next.mistakes) {
        play('deny');
        setShake((k) => k + 1);
        setMsg(`앗, ${nameGa(pick)} 겹쳐요! 빨간 칸을 봐요`);
      } else {
        const whole = completedUnits(shape, next.grid, i);
        if (whole.length && !isFull(next.grid)) {
          play('pop');
          setSpark((s) => ({ cells: new Set(whole.flatMap((u) => u.cells)), key: s.key + 1 }));
          setMsg(`${unitName(whole[0].kind)} 완성! ✨`);
        } else {
          play('place');
          setMsg(isFull(next.grid) && !isSolved(shape, next.grid) ? '겹치는 친구가 있어요. 빨간 칸을 봐요!' : null);
        }
      }
      setPop(i);
    }
    setHistory((h) => [...h, { grid: next.grid, marks: next.marks }]);
  };

  const showHint = () => {
    setArmReset(false);
    const h = hintFor({ shape, givens, grid, marks: snap.marks, mistakes: 0, hints: 0 }, answer);
    if (!h) return;
    play('pop');
    // Hints place animals, never pencil marks.
    setPencil(false);
    setHint(h);
    if (h.type === 'wrong') {
      // Pointing at a wrong friend is free: it only shows what the child could find by looking.
      setPick(grid[h.cell]);
      setMsg('반짝이는 친구는 자리가 달라요. 누르면 빠져요');
      return;
    }
    if (!paid.current.has(h.step.cell)) {
      paid.current.add(h.step.cell);
      setHints((k) => k + 1);
    }
    const { animal, unit, kind } = h.step;
    setPick(animal);
    if (kind === 'last' && unit) setMsg(`이 ${unitName(unit.kind)}의 마지막 빈칸: ${nameGa(animal)} 빠졌어요!`);
    else if (kind === 'hidden' && unit) setMsg(`이 ${unitName(unit.kind)}에서 ${nameNun(animal)} 여기만 돼요! ✕ 칸은 안 돼요`);
    else setMsg(`이 칸엔 ${nameGa(animal)} 딱 맞아요! 다른 친구는 줄과 방에 다 있어요`);
  };

  const undo = () => {
    setHint(null);
    setMsg(null);
    setArmReset(false);
    play('erase');
    setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  };
  /** First tap asks, second tap starts a fresh try (board, stars and pencil all reset). */
  const reset = () => {
    if (!armReset) {
      setArmReset(true);
      setHint(null);
      setMsg('한 번 더 누르면 처음부터 새로 해요');
      play('swish');
      return;
    }
    setArmReset(false);
    setHint(null);
    setMsg('처음부터 새로! 별도 다시 세요');
    setMistakes(0);
    setHints(0);
    paid.current.clear();
    setPencil(false);
    play('erase');
    setHistory((h) => [h[0]]);
  };

  const step = hint?.type === 'step' ? hint.step : null;
  const hintCell = hint ? (hint.type === 'wrong' ? hint.cell : hint.step.cell) : -1;
  const unitCells = new Set(
    step?.unit ? step.unit.cells : step ? units(shape).filter((u) => u.kind !== 'diag' && u.cells.includes(step.cell)).flatMap((u) => u.cells) : [],
  );
  const why = step ? whyHidden(shape, grid, step) : { blocked: [], blockers: [] };
  const blocked = new Set(why.blocked);
  const blockers = new Set(why.blockers);
  const started = history.length > 1 || mistakes + hints > 0;
  const status = won
    ? stage.sticker !== undefined
      ? `${stage.chapter.split(' ')[0]} 끝! ${ANIMALS[stage.sticker].name} 스티커를 받았어요 🎉`
      : '모두 찾았어요! 🎉'
    : msg ?? (!started && stage.tip ? stage.tip : `빈칸 ${empty}개${pencil ? ' · ✏️ 연필' : ''}`);

  const n = stage.n;
  const edge = Math.max(2, Math.round(cellPx * 0.06));
  const pad = Math.max(1.5, cellPx * 0.045);
  const onDiag = (i: number) => shape.diag && (rowOf(shape, i) === colOf(shape, i) || rowOf(shape, i) + colOf(shape, i) === n - 1);
  const bigMarks = cellPx >= 64 || n === 4;

  const marksFor = (i: number) => {
    const m = snap.marks[i];
    if (bigMarks) {
      return (
        <span className={`asd-marks c${n === 4 ? 2 : 3}`} aria-hidden>
          {Array.from({ length: n }, (_, a) => (
            <span key={a}>{m & (1 << a) ? <AnimalFace art={stage.animals[a]} /> : null}</span>
          ))}
        </span>
      );
    }
    // Small cells: the picked friend's mark is a big see-through face, the others coloured dots.
    return (
      <span className="asd-marks small" aria-hidden>
        {m & (1 << pick) ? <AnimalFace art={stage.animals[pick]} className="asd-mark-big" /> : null}
        <span className="asd-dots">
          {Array.from({ length: n }, (_, a) => (m & (1 << a) && a !== pick ? <i key={a} style={{ background: ANIMALS[stage.animals[a]].color }} /> : null))}
        </span>
      </span>
    );
  };

  const cell = (i: number) => {
    const v = grid[i];
    const r = rowOf(shape, i);
    const c = colOf(shape, i);
    const room = shape.room[i];
    const side = (j: number, inside: boolean) => !inside || shape.room[j] !== room;
    const top = side(i - n, r > 0);
    const bottom = side(i + n, r < n - 1);
    const left = side(i - 1, c > 0);
    const right = side(i + 1, c < n - 1);
    const cls = ['asd-cell', `rc${colors[room]}`];
    if (givens[i]) cls.push('given');
    else if (v >= 0) cls.push('mine');
    if (bad.has(i)) cls.push('bad');
    if (v >= 0 && v === pick && !won) cls.push('same');
    if (i === hintCell) cls.push(hint?.type === 'wrong' ? 'hint-wrong' : 'hint');
    if (unitCells.has(i)) cls.push('unit');
    if (blockers.has(i)) cls.push('why');
    if (onDiag(i)) cls.push('diag');
    if (spark.cells.has(i)) cls.push(`spark${spark.key % 2}`);
    const label = `${r + 1}줄 ${c + 1}번째 칸, ${v >= 0 ? name(v) : '빈칸'}${givens[i] ? ' (처음부터)' : ''}`;
    const half = edge / 2;
    const style = {
      '--d': `${(r + c) * 45}ms`,
      borderWidth: `${top ? half : 0}px ${right ? half : 0}px ${bottom ? half : 0}px ${left ? half : 0}px`,
      padding: `${pad}px`,
    } as CSSProperties;
    return (
      <button key={i} data-i={i} className={cls.join(' ')} style={style} onClick={() => press(i)} aria-label={label}>
        <span className="asd-tile">
          {v >= 0 ? (
            <AnimalFace key={`${v}-${i === pop ? history.length : 0}-${bad.has(i) ? shake : 0}`} art={stage.animals[v]} className={`asd-face${i === pop ? ' pop' : ''}`} />
          ) : i === hintCell && step ? (
            <AnimalFace art={stage.animals[step.animal]} className="asd-face ghost" />
          ) : blocked.has(i) ? (
            <span className="asd-nope" aria-hidden>
              ✕
            </span>
          ) : snap.marks[i] ? (
            marksFor(i)
          ) : null}
        </span>
      </button>
    );
  };

  const p = plan;
  const aspect = p ? p.bw / p.bh : 1 / 1.22;
  const rootStyle = {
    '--n': n,
    '--edge': `${edge}px`,
    ...(p ? { '--gap': `${p.gap}px`, '--pc': p.cols, '--pr': p.rows } : {}),
  } as CSSProperties;
  const deco = stage.deco ?? '✨';
  const tracks = (k: number) => `repeat(${k}, minmax(0, 1fr))`;
  const paletteTracks: CSSProperties =
    p?.mode === 'side'
      ? { gridTemplateColumns: tracks(p.cols), gridTemplateRows: tracks(p.rows * 2) }
      : { gridTemplateColumns: tracks((p?.cols ?? n) * 2), gridTemplateRows: tracks(p?.rows ?? 1) };
  /** Where pick `a` sits: rows of `cols` (under the grid) or columns of `rows` (beside it); a short last line is centred. */
  const pickPlace = (a: number): CSSProperties => {
    const rows = p?.rows ?? 1;
    const cols = p?.cols ?? n;
    if (p?.mode === 'side') {
      const col = Math.floor(a / rows);
      const inLast = n - col * rows;
      const off = col === cols - 1 ? rows - Math.min(rows, inLast) : 0;
      return { gridColumn: col + 1, gridRow: `${2 * (a % rows) + off + 1} / span 2` };
    }
    const row = Math.floor(a / cols);
    const inLast = n - row * cols;
    const off = row === rows - 1 ? cols - Math.min(cols, inLast) : 0;
    return { gridRow: row + 1, gridColumn: `${2 * (a % cols) + off + 1} / span 2` };
  };

  return (
    <LabLayout
      aspect={aspect}
      status={status}
      board={
        <div ref={ref} className={`asd-root ${p ? p.mode : 'bottom'} n${n}${won ? ' won' : ''}`} style={rootStyle}>
          <div className="asd-gridwrap">
            <div className="asd-grid" role="group" aria-label="동물 스도쿠 판">
              {grid.map((_, i) => cell(i))}
            </div>
            {shape.diag ? (
              <svg className="asd-diag" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                <path d="M4 4 L96 96 M96 4 L4 96" />
              </svg>
            ) : null}
            {won ? (
              <div className="asd-burst" aria-hidden>
                {Array.from({ length: 10 }, (_, k) => (
                  <span key={k} style={{ '--a': `${k * 36}deg` } as CSSProperties}>
                    {deco}
                  </span>
                ))}
              </div>
            ) : null}
            {won && stage.sticker !== undefined ? (
              <div className="asd-sticker" aria-hidden>
                <AnimalFace art={stage.sticker} />
                <b>스티커!</b>
              </div>
            ) : null}
          </div>
          <div className="asd-palette" role="group" aria-label="동물 고르기" style={paletteTracks}>
            {stage.animals.map((art, a) => (
              <button
                key={a}
                className={`asd-pick${pick === a ? ' on' : ''}${counts[a] >= n ? ' full' : ''}`}
                style={pickPlace(a)}
                aria-pressed={pick === a}
                aria-label={`${ANIMALS[art].name} 고르기`}
                onClick={() => {
                  choose(a);
                  setMsg(null);
                }}
              >
                <AnimalFace art={art} />
                {counts[a] >= n ? (
                  <span className="asd-check" aria-hidden>
                    ✓
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" pressed={armReset} disabled={!started || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
          {pencilOk ? (
            <LabTool
              icon="✏️"
              label="연필"
              pressed={pencil}
              disabled={done}
              onClick={() => {
                setArmReset(false);
                setHint(null);
                setPencil((v) => !v);
                setMsg(pencil ? '연필 끔' : '연필: 작은 그림으로 메모해요');
                play('swish');
              }}
            />
          ) : null}
        </>
      }
    />
  );
}
