import { Icon } from '../ui/primitives/Icon';
import { IconButton } from '../ui/primitives/Button';
import { BoardFirst, BoardMap, showBoard } from '../ui/BoardFirst';
import { StageCompletion } from '../ui/StageCompletion';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { GameProps } from '../worlds';
import { loadProgress } from '../storage';
import { starsFor } from '../engine/stars';
import { isMuted, play, setMuted } from '../ui/sound';
import { Artwork, threadColor } from './Artwork';
import { CLOUD_CHAPTERS, CLOUD_STAGES, revealName } from './stages';
import { isSolved, lines, lineName, logicalHint, runs, type CloudStage, type Deduction, type Mark } from './model';
import { clearDraft, loadDraft, loadSettings, saveDraft, saveSettings, type CloudSettings } from './settings';
import './cloud.css';

interface Snapshot { marks: Mark[]; moves: number }
interface Stroke {
  start: number; value: Mark; erase: boolean; axis: 'row' | 'col' | null; end: number;
  moved: boolean; timer: number; pointer: number;
}
const LONG_PRESS_MS = 420;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const clueText = (clue: number[]) => clue.join('·') || '0';
const shortScreen = () => typeof window !== 'undefined' && window.matchMedia('(max-height: 480px)').matches;

/** Cell size that lets the whole board, clues included, fill the free area. */
function useBoardFit(stage: CloudStage) {
  const area = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ cell: 44, font: 14, rowW: 56, colH: 56 });
  useLayoutEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Width of the longest row clue (digits and gaps); height of the tallest column clue.
    const rowDigits = Math.max(1, ...stage.clues.rows.map(c => (c.length ? c.join('').length : 1)));
    const rowGaps = Math.max(0, ...stage.clues.rows.map(c => c.length - 1));
    const colCount = Math.max(1, ...stage.clues.cols.map(c => c.length || 1));
    const measure = () => {
      if (shortScreen()) return; // The cover screen scales the whole board instead.
      const width = el.clientWidth - 6, height = el.clientHeight - 6;
      if (width <= 0 || height <= 0) return;
      let cell = 56, font = 14, rowW = 56, colH = 56;
      for (let i = 0; i < 4; i++) {
        font = clamp(cell * .44, 12, 19);
        rowW = Math.max(44, Math.ceil(rowDigits * font * .62 + rowGaps * 4 + 8));
        colH = Math.max(44, Math.ceil(colCount * font * 1.12 + 10));
        cell = Math.floor(Math.min((width - rowW) / stage.cols, (height - colH) / stage.rows, 88));
      }
      cell = Math.max(cell, 18);
      setFit(prev => prev.cell === cell && prev.rowW === rowW && prev.colH === colH ? prev : { cell, font, rowW, colH });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el); measure();
    return () => observer.disconnect();
  }, [stage]);
  return { area, ...fit };
}

export function CloudScreen({ stage, onBack, onNext, onCleared, hasNext, bestStars }: GameProps<CloudStage>) {
  const blank = (): Snapshot => ({ marks: Array<Mark>(stage.rows * stage.cols).fill(0), moves: 0 });
  // A half-done board survives a reload or Android closing the app.
  const [draft] = useState(() => loadDraft(stage.id, stage.rows * stage.cols));
  const [history, setHistory] = useState<Snapshot[]>(() => [draft ? { marks: draft.marks as Mark[], moves: draft.moves } : blank()]);
  const [preview, setPreview] = useState<Mark[] | null>(null);
  const [tool, setTool] = useState<1 | 2>(1);
  const [hinted, setHinted] = useState(draft?.hinted ?? false);
  const [hint, setHint] = useState<Deduction | null>(null);
  const [proof, setProof] = useState(false);
  const [note, setNote] = useState('');
  const [zoom, setZoom] = useState(false);
  const [focus, setFocus] = useState<{ axis: 'row' | 'col'; index: number } | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [settings, updateSettings] = useState<CloudSettings>(loadSettings);
  const [muted, updateMuted] = useState(isMuted);
  const heading = useRef<HTMLHeadingElement>(null);
  const recorded = useRef(false);
  const stroke = useRef<Stroke | null>(null);
  const board = useBoardFit(stage);
  const { marks: state, moves } = history[history.length - 1];
  const shown = preview ?? state;
  const won = useMemo(() => isSolved(stage.clues, state), [stage, state]);
  const conflict = useMemo(() => won ? undefined : lines(stage.clues, state).find(l => !l.candidates.length), [stage, state, won]);
  const satisfied = (clue: number[], cells: number[]) => runs(cells.map(i => shown[i] === 1 ? 1 : 0)).join() === clue.join();
  const stars = starsFor(moves, stage.par, hinted);
  const collected = useMemo(() => {
    if (!menu) return [];
    const saved = loadProgress();
    return CLOUD_STAGES.filter(s => saved.stars[s.id] || (s.id === stage.id && (won || bestStars > 0)));
  }, [menu, stage.id, won, bestStars]);
  const chapter = CLOUD_CHAPTERS.find(c => stage.number > c.start && stage.number <= c.start + c.count) ?? CLOUD_CHAPTERS[0];
  const secret = !!stage.answer && !won;
  const wrong = (c: number) => settings.check && shown[c] !== 0 && (shown[c] === 1) !== (stage.goal[c] === 1);
  const tight = board.cell < 44 && (stage.cols >= 6 || stage.rows >= 6);
  const cell = zoom ? Math.max(board.cell, 44) : board.cell;
  const emptyMark = settings.dot ? '•' : '×';

  useLayoutEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  useEffect(() => {
    if (won && !recorded.current) { recorded.current = true; play('arrive'); onCleared(stage.id, stars); }
    if (!won) recorded.current = false;
  }, [won, stage.id, stars, onCleared]);
  useEffect(() => {
    if (won || state.every(v => v === 0)) clearDraft(stage.id);
    else saveDraft({ stageId: stage.id, marks: state, moves, hinted });
  }, [won, state, moves, hinted, stage.id]);
  function clearHint() { setHint(null); setNote(''); setProof(false); }
  function undo() { setHistory(h => h.length > 1 ? h.slice(0, -1) : h); clearHint(); }
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      if (e.key === 'Escape') { setMenu(false); setProof(false); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  function changeSettings(patch: Partial<CloudSettings>) {
    updateSettings(s => { const next = { ...s, ...patch }; saveSettings(next); return next; });
  }

  /** Cells a stroke covers: the start cell, then a straight run along the locked line. */
  function strokeCells(s: Stroke): number[] {
    if (!s.moved || s.axis === null) return [s.start];
    const sx = s.start % stage.cols, sy = Math.floor(s.start / stage.cols);
    const ex = s.end % stage.cols, ey = Math.floor(s.end / stage.cols);
    const out: number[] = [];
    if (s.axis === 'row') for (let x = Math.min(sx, ex); x <= Math.max(sx, ex); x++) out.push(sy * stage.cols + x);
    else for (let y = Math.min(sy, ey); y <= Math.max(sy, ey); y++) out.push(y * stage.cols + sx);
    return out;
  }
  /** Setting never overwrites the other mark (except the touched cell); erasing clears only this mark. */
  function applyStroke(base: Mark[], cells: number[], value: Mark, erase: boolean, start: number): Mark[] {
    const next = [...base];
    for (const c of cells) {
      if (erase) { if (base[c] === value) next[c] = 0; }
      else if (c === start || base[c] === 0) next[c] = value;
    }
    return next;
  }
  /** Optional helper: a line whose filled runs already match its clue gets × on the rest. */
  function autoCross(marks: Mark[]): Mark[] {
    if (!settings.autoCross) return marks;
    const next = [...marks];
    for (const line of lines(stage.clues, marks)) {
      if (runs(line.cells.map(i => marks[i] === 1 ? 1 : 0)).join() !== line.clue.join()) continue;
      for (const c of line.cells) if (next[c] === 0) next[c] = 2;
    }
    return next;
  }
  /** One stroke = one undo step. Each cell painted or un-painted counts once toward par; × marks are free. */
  function commit(cells: number[], value: Mark, erase: boolean, start: number) {
    const base = state;
    const drawn = applyStroke(base, cells, value, erase, start);
    if (drawn.every((v, i) => v === base[i])) return;
    const painted = drawn.filter((v, i) => (v === 1) !== (base[i] === 1)).length;
    const next = autoCross(drawn);
    setHistory(h => [...h, { marks: next, moves: h[h.length - 1].moves + painted }]);
    play(!erase && value === 1 ? 'place' : 'erase'); clearHint();
  }
  /** Keyboard and hint taps: toggle one cell like a tap. */
  function mark(c: number, value: Mark = tool) { commit([c], value, state[c] === value, c); }

  function cellAt(x: number, y: number): number | null {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-cell]');
    return el && el.closest('.cloud-board') ? Number(el.dataset.cell) : null;
  }
  function onCellDown(e: ReactPointerEvent<HTMLButtonElement>, c: number) {
    if (e.button > 0 || won) return;
    // A second finger while a stroke is going: ignore it rather than dropping the first stroke.
    if (stroke.current && stroke.current.pointer !== e.pointerId) { e.preventDefault(); return; }
    // Keep focus where it is: a winning tap must not pull focus from the result's first button.
    e.preventDefault();
    if (stroke.current) window.clearTimeout(stroke.current.timer);
    const s: Stroke = { start: c, value: tool, erase: state[c] === tool, axis: null, end: c, moved: false, timer: 0, pointer: e.pointerId };
    // Long press: the other mark, so × works without switching tools.
    s.timer = window.setTimeout(() => {
      if (stroke.current !== s || s.moved) return;
      s.value = tool === 1 ? 2 : 1; s.erase = state[c] === s.value;
      try { navigator.vibrate?.(12); } catch { /* not allowed before a gesture on some browsers */ }
      setPreview(applyStroke(state, [c], s.value, s.erase, c));
    }, LONG_PRESS_MS);
    stroke.current = s; setCursor(c);
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== s.pointer) return;
      const at = cellAt(ev.clientX, ev.clientY);
      if (at === null || at === s.end) return;
      if (!s.moved) {
        s.moved = true; window.clearTimeout(s.timer);
        const dx = Math.abs(at % stage.cols - c % stage.cols), dy = Math.abs(Math.floor(at / stage.cols) - Math.floor(c / stage.cols));
        s.axis = dx >= dy ? 'row' : 'col';
      }
      s.end = at;
      setPreview(applyStroke(state, strokeCells(s), s.value, s.erase, s.start));
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== s.pointer) return;
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      window.clearTimeout(s.timer);
      if (stroke.current !== s) return;
      stroke.current = null; setPreview(null);
      // A cancelled pointer is usually the browser taking over for a scroll (zoomed board): never paint from it.
      if (ev.type === 'pointercancel') return;
      commit(strokeCells(s), s.value, s.erase, s.start);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }

  function askHint() {
    if (settings.check && stage.goal.some((g, i) => state[i] !== 0 && (state[i] === 1) !== (g === 1))) {
      setHint(null); setNote('빨간 점선 칸이 틀렸어요. 그 칸부터 고쳐 봐요.'); return;
    }
    const deduction = logicalHint(stage.clues, state);
    setHint(deduction); setProof(false);
    if (deduction) { setHinted(true); setFocus(deduction.line); setNote(''); }
    else setNote(conflict ? `${lineName(conflict)}의 표시와 숫자가 맞지 않아요. 이 줄의 표시를 지우거나 되돌려 보세요.` : '지금 표시로는 한 줄만 보고 정할 칸이 없어요. 최근 표시를 되돌려 살펴봐요.');
  }
  /** Starting over is one undo step, so a mis-tap on 처음부터 never loses a big board. */
  function reset() {
    showBoard(); setHinted(false); clearHint();
    if (!(state.every(v => v === 0) && moves === 0)) setHistory(h => [...h, blank()]);
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>, c: number) {
    const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -stage.cols, ArrowDown: stage.cols };
    if (!(e.key in delta)) return;
    e.preventDefault();
    const next = c + delta[e.key];
    if (next >= 0 && next < state.length && (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || Math.floor(next / stage.cols) === Math.floor(c / stage.cols))) {
      document.getElementById(`cloud-cell-${next}`)?.focus();
    }
  }
  const cy = cursor === null ? -1 : Math.floor(cursor / stage.cols), cx = cursor === null ? -1 : cursor % stage.cols;
  const activeLine = (y: number, x: number) => focus ? (focus.axis === 'row' ? focus.index === y : focus.index === x) : (y === cy || x === cx);
  const message = conflict
    ? <><strong>{lineName(conflict)}의 숫자와 표시가 맞지 않아요.</strong> 고치거나 되돌려 봐요.</>
    : note || (hint ? hint.reason : won ? <>짠! <strong>{revealName(stage)}</strong> 완성!</> : zoom ? '큰 판은 손가락으로 밀어서 살펴봐요.' : stage.lesson);
  const boardStyle = {
    '--cloud-cols': stage.cols, '--cloud-rows': stage.rows, '--cell': `${cell}px`,
    '--clue-font': `${zoom ? 14 : board.font}px`, '--row-clue': `${zoom ? Math.max(board.rowW, 48) : board.rowW}px`,
    '--col-clue': `${zoom ? Math.max(board.colH, 48) : board.colH}px`,
  } as CSSProperties;

  return <main className={`cloud-screen${won ? ' is-won' : ''}${zoom ? ' is-zoomed' : ''}`}>
    <header className="cloud-header">
      <IconButton icon="back" onClick={onBack} label="← 스테이지 고르기" />
      <div className="cloud-heading">
        <p><span>{chapter.title} · {stage.label.replace('STAGE ', '')}</span> <span className="cloud-score" aria-label={`${moves}번 표시, 별 셋은 ${stage.par}번 이하${hinted ? ', 힌트 사용: 최대 별 둘' : ''}`}>✚ {moves}/{stage.par}{hinted ? ' 💡' : ''}</span></p>
        <h1 ref={heading} tabIndex={-1}>{secret ? `${stage.title}?` : revealName(stage)}</h1>
      </div>
      <IconButton icon={muted ? 'mute' : 'sound'} label={muted ? '소리 켜기' : '소리 끄기'} onClick={() => { setMuted(!muted); updateMuted(!muted); }} aria-pressed={muted} />
      <button className="cloud-icon" aria-label="메뉴: 작품 모음과 설정" aria-expanded={menu} onClick={() => setMenu(true)}><span aria-hidden="true">☰</span></button>
    </header>
    <BoardFirst status={conflict ? `${lineName(conflict)}의 표시를 고쳐 봐요` : <>{moves}번 표시</>}>
      <div className="cloud-toolbar" role="group" aria-label="바느질 도구">
        <button className="cloud-mode cloud-mode-fill" aria-label="✚ 수놓기" aria-pressed={tool === 1} onClick={() => setTool(1)}><span className="cloud-swatch" aria-hidden="true" /><span className="cloud-mode-name">칠하기</span></button>
        <button className="cloud-mode cloud-mode-cross" aria-label="× 빈칸" aria-pressed={tool === 2} onClick={() => setTool(2)}><span className="cloud-swatch" aria-hidden="true">{emptyMark}</span><span className="cloud-mode-name">{settings.dot ? '점 찍기' : '엑스'}</span></button>
        <button className="cloud-mode cloud-cover-undo" aria-label="↶ 되돌리기" onClick={undo} disabled={history.length === 1}><span className="cloud-swatch" aria-hidden="true">↶</span><span className="cloud-mode-name">되돌리기</span></button>
      </div>
      <BoardMap>
        <div className="cloud-scroll" ref={board.area} role="region" aria-label="자수판">
          <div className={`cloud-board${won ? ' is-finished' : ''}`} role="group" aria-label="숫자 단서와 자수 칸" style={boardStyle} onContextMenu={e => e.preventDefault()}>
            <span className="cloud-corner" aria-hidden="true">{stage.cols > 1 ? '↕↔' : ''}</span>
            {stage.clues.cols.map((clue, x) => {
              const cells = Array.from({ length: stage.rows }, (_, y) => y * stage.cols + x);
              const on = focus ? focus.axis === 'col' && focus.index === x : x === cx;
              return <button className={`cloud-clue cloud-col${on ? ' selected' : ''}${satisfied(clue, cells) ? ' done' : ''}`} key={`col${x}`} aria-label={`${x + 1}열 단서 ${clueText(clue)}`} aria-pressed={focus?.axis === 'col' && focus.index === x} onClick={() => setFocus(f => f?.axis === 'col' && f.index === x ? null : { axis: 'col', index: x })}>{(clue.length ? clue : [0]).map((n, i) => <span key={i}>{n}</span>)}</button>;
            })}
            {stage.clues.rows.map((clue, y) => {
              const cells = Array.from({ length: stage.cols }, (_, x) => y * stage.cols + x);
              const on = focus ? focus.axis === 'row' && focus.index === y : y === cy;
              return <div className="cloud-board-row" key={y}>
                <button className={`cloud-clue cloud-row${on ? ' selected' : ''}${satisfied(clue, cells) ? ' done' : ''}`} aria-label={`${y + 1}행 단서 ${clueText(clue)}`} aria-pressed={focus?.axis === 'row' && focus.index === y} onClick={() => setFocus(f => f?.axis === 'row' && f.index === y ? null : { axis: 'row', index: y })}>{(clue.length ? clue : [0]).map((n, i) => <span key={i}>{n}</span>)}</button>
                {cells.map(c => {
                  const x = c % stage.cols, value = shown[c];
                  const classes = ['cloud-cell', `mark-${value}`, activeLine(y, x) && 'line-active', hint?.cell === c && 'cloud-hint-cell', wrong(c) && 'is-wrong',
                    x % 5 === 4 && x < stage.cols - 1 && 'guide-x', y % 5 === 4 && y < stage.rows - 1 && 'guide-y'].filter(Boolean).join(' ');
                  return <button id={`cloud-cell-${c}`} data-cell={c} data-mark={value} key={c} className={classes}
                    style={won && value === 1 ? { color: threadColor(stage, c) } : undefined}
                    aria-label={`${y + 1}행 ${x + 1}열, ${['아직 모름', '수놓음', '빈칸 ×'][value]}${wrong(c) ? ', 틀렸어요' : ''}`}
                    onPointerDown={e => onCellDown(e, c)}
                    onClick={e => { if (e.detail === 0 && !won) { setCursor(c); mark(c); } }}
                    onFocus={() => setCursor(c)} onKeyDown={e => navigate(e, c)}>
                    {value === 1 ? <svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="5" fill="currentColor" /><path d="M7 9.5Q7 7 9.5 7H19" stroke="#fff" strokeOpacity=".45" strokeWidth="2.5" strokeLinecap="round" fill="none" /></svg>
                      : value === 2 ? <span aria-hidden="true">{emptyMark}</span> : null}
                  </button>;
                })}
              </div>;
            })}
          </div>
        </div>
      </BoardMap>
    </BoardFirst>
    <div className="cloud-feedback" role="status" aria-live="polite">
      {stage.rows * stage.cols >= 25 && <svg className="cloud-preview" viewBox={`0 0 ${stage.cols} ${stage.rows}`} aria-hidden="true" preserveAspectRatio="xMidYMid meet">
        {shown.map((v, i) => v === 1 ? <rect key={i} x={i % stage.cols} y={Math.floor(i / stage.cols)} width="1.02" height="1.02" fill={won ? threadColor(stage, i) : 'currentColor'} /> : null)}
      </svg>}
      <p>{message}</p>
      {hint && !won && <div className="cloud-feedback-actions">
        <button className="cloud-primary" onClick={() => mark(hint.cell, hint.value)}>{hint.value === 1 ? '칠하기' : `${emptyMark} 표시`}</button>
        <button aria-expanded={proof} onClick={() => setProof(v => !v)}>왜?</button>
      </div>}
      {won && <div className="cloud-feedback-actions">
        <button aria-label="↶ 되돌리기" onClick={undo}><span aria-hidden="true">↶</span></button>
        <button aria-label="↻ 처음부터" onClick={reset}><span aria-hidden="true">↻ 다시</span></button>
      </div>}
      {conflict && !won && <div className="cloud-feedback-actions"><button aria-label="직전 표시 되돌리기" onClick={undo}><span aria-hidden="true">↶</span></button></div>}
    </div>
    {!won && <div className="cloud-tools" role="group" aria-label="도움 도구">
      <button aria-label="↶ 되돌리기" onClick={undo} disabled={history.length === 1}><span aria-hidden="true">↶</span><small aria-hidden="true">되돌리기</small></button>
      <button aria-label="↻ 처음부터" onClick={reset}><span aria-hidden="true">↻</span><small aria-hidden="true">처음부터</small></button>
      <button aria-label="한 줄 힌트" onClick={askHint}><span aria-hidden="true">💡</span><small aria-hidden="true">힌트</small></button>
      {(tight || zoom) && <button className="cloud-zoom" aria-label={zoom ? '판 한눈에 보기' : '칸 크게 보기'} aria-pressed={zoom} onClick={() => setZoom(v => !v)}><Icon name={zoom ? 'zoomOut' : 'zoomIn'} /><small aria-hidden="true">{zoom ? '한눈에' : '크게 보기'}</small></button>}
    </div>}
    {won && <StageCompletion className="cloud-clear" actionsClassName="cloud-clear-actions" stars={stars} hasNext={hasNext} onNext={onNext} onBack={onBack} nextClassName="cloud-primary" />}
    {hint && proof && <section className="cloud-sheet cloud-proof" aria-label="한 줄 힌트의 근거">
      <p>{lineName(hint.line)}에 놓을 수 있는 모양 {hint.line.candidates.length}가지. 모두 같은 칸은 확실해요.</p>
      <div className="cloud-candidates">{hint.line.candidates.slice(0, 12).map((p, i) => <div key={i} aria-label={p.map(v => v ? '수' : '빈').join(' ')}>{p.map((v, k) => <span key={k} className={hint.line.cells[k] === hint.cell ? 'target' : ''}>{v ? '✚' : '·'}</span>)}</div>)}</div>
      {hint.line.candidates.length > 12 && <p>…그리고 {hint.line.candidates.length - 12}가지 더</p>}
      <button onClick={() => setProof(false)}>닫기</button>
    </section>}
    {menu && <div className="cloud-sheet-backdrop" onClick={() => setMenu(false)}>
      <section className="cloud-sheet cloud-menu" role="dialog" aria-modal="true" aria-label="작품 모음과 설정" onClick={e => e.stopPropagation()}>
        <div className="cloud-sheet-head"><h2>공방 메뉴</h2><button onClick={() => setMenu(false)} aria-label="메뉴 닫기">✕</button></div>
        <fieldset className="cloud-settings"><legend>도우미</legend>
          <label><input type="checkbox" checked={settings.check} onChange={e => changeSettings({ check: e.target.checked })} /> 틀린 칸 알려주기</label>
          <label><input type="checkbox" checked={settings.autoCross} onChange={e => changeSettings({ autoCross: e.target.checked })} /> 다 찬 줄은 자동으로 {emptyMark}</label>
          <label><input type="checkbox" checked={settings.dot} onChange={e => changeSettings({ dot: e.target.checked })} /> 빈칸을 × 대신 • 로 표시</label>
        </fieldset>
        <section className="cloud-gallery" aria-label="작품 모음">
          <h2>작품 모음 {collected.length} / {CLOUD_STAGES.length}</h2>
          {!collected.length && <p>첫 작품을 수놓아 여기에 걸어 보세요.</p>}
          <div>{CLOUD_STAGES.map(s => collected.includes(s)
            ? <figure key={s.id}><Artwork stage={s} /><figcaption>{s.number}. {revealName(s)}</figcaption></figure>
            : <div key={s.id} className="cloud-gallery-empty" aria-label={`${s.number}번 아직 비어 있어요`}><span aria-hidden="true">?</span><small aria-hidden="true">{s.number}</small></div>)}</div>
        </section>
        <details className="cloud-rules"><summary>바느질 규칙 · 별 안내</summary>
          <p>숫자는 이어서 칠하는 칸의 개수예요. 2·1은 두 칸, 한 칸 이상 쉬고, 한 칸. 0은 그 줄을 모두 비워요. ×(또는 •)는 확실한 빈칸이에요.</p>
          <p>누르면 칠하고, 같은 칸을 다시 누르면 지워요. 손가락을 끌면 한 줄을 한 번에 칠해요. 꾹 누르면 반대 표시(칠하기 ↔ ×)가 돼요.</p>
          <p>칠한 칸이 모든 숫자와 맞으면 완성! 남은 칸에 ×를 다 놓지 않아도 돼요. ×는 세지 않고 칠하기(지우기 포함)만 세어요. ✚ 숫자가 목표 이하면 ★★★, 두 번 더까지 ★★예요. 되돌린 표시는 횟수에서 빠져요. 힌트를 쓰면 이번 판은 최대 ★★예요.</p>
        </details>
      </section>
    </div>}
  </main>;
}
