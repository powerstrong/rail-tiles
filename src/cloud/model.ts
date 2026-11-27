/** 0 = unknown, 1 = thread, 2 = deliberately empty. */
export type Mark = 0 | 1 | 2;
export interface Clues { rows: number[][]; cols: number[][] }
export interface CloudStage {
  id: string; number: number; title: string; label: string; rows: number; cols: number;
  goal: number[]; clues: Clues; lesson: string; par: number;
  /** Hidden pictures (31+): the name revealed on clearing; `title` is then a riddle. */
  answer?: string;
  /** One colour letter per cell (see THREAD_COLORS), '.' for empty. */
  colors?: string;
  difficulty?: number;
}
export function runs(line: number[]): number[] {
  const result: number[] = [];
  let n = 0;
  for (const v of [...line, 0]) { if (v === 1) n++; else if (n) { result.push(n); n = 0; } }
  return result;
}
export const cluesOf = (goal: number[], rows: number, cols: number): Clues => ({
  rows: Array.from({ length: rows }, (_, y) => runs(goal.slice(y * cols, (y + 1) * cols))),
  cols: Array.from({ length: cols }, (_, x) => runs(Array.from({ length: rows }, (_, y) => goal[y * cols + x]))),
});
/** Enumerate placements from the clue alone. No stored artwork is consulted.
 * Blocks are placed left to right, pruning against the marks, so a 10-cell line
 * never walks all 1024 masks. Output order is not part of the contract. */
export function patterns(size: number, clue: number[], marks: number[] = Array(size).fill(0)): number[][] {
  const out: number[][] = [], line = Array(size).fill(0);
  const tail = clue.map((_, b) => clue.slice(b + 1).reduce((n, c) => n + c + 1, 0));
  const place = (b: number, start: number) => {
    if (b === clue.length) {
      for (let i = start; i < size; i++) if (marks[i] === 1) return;
      out.push(line.slice()); return;
    }
    const len = clue[b];
    for (let s = start; s + len + tail[b] <= size; s++) {
      if (s > start && marks[s - 1] === 1) break;
      if (s + len < size && marks[s + len] === 1) continue;
      let open = true;
      for (let k = s; k < s + len; k++) if (marks[k] === 2) { open = false; break; }
      if (!open) continue;
      for (let k = s; k < s + len; k++) line[k] = 1;
      place(b + 1, s + len + 1);
      for (let k = s; k < s + len; k++) line[k] = 0;
    }
  };
  place(0, 0);
  return out;
}
export interface Line {
  axis: 'row' | 'col'; index: number; cells: number[]; clue: number[]; candidates: number[][];
}
export function lines(clues: Clues, state: number[]): Line[] {
  const rows = clues.rows.length, cols = clues.cols.length;
  return (['row', 'col'] as const).flatMap(axis => (axis === 'row' ? clues.rows : clues.cols).map((clue, index) => {
    const cells = Array.from({ length: axis === 'row' ? cols : rows }, (_, k) => axis === 'row' ? index * cols + k : k * cols + index);
    return { axis, index, cells, clue, candidates: patterns(cells.length, clue, cells.map(i => state[i])) };
  }));
}
/** Child-friendly line names: "가로 3번째 줄" / "세로 2번째 줄". */
export const lineName = (line: Pick<Line, 'axis' | 'index'>) => `${line.axis === 'row' ? '가로' : '세로'} ${line.index + 1}번째 줄`;
export interface Deduction { line: Line; cell: number; value: Mark; reason: string }
export function logicalHint(clues: Clues, state: number[]): Deduction | null {
  const all = lines(clues, state);
  if (all.some(l => !l.candidates.length)) return null;
  for (const line of all) {
    for (let k = 0; k < line.cells.length; k++) {
      const cell = line.cells[k], v = line.candidates[0][k];
      if (state[cell] || !line.candidates.every(p => p[k] === v)) continue;
      const clue = line.clue.join('·') || '0';
      const why = line.clue.length === 0 ? '0은 모두 비우라는 뜻이에요.'
        : line.candidates.length === 1 ? '숫자 묶음과 사이의 빈칸을 놓는 방법이 하나뿐이에요.'
        : `숫자를 놓는 ${line.candidates.length}가지 방법이 이 칸에서 모두 겹쳐요.`;
      return { line, cell, value: v ? 1 : 2, reason: `${lineName(line)} 숫자 ${clue}: ${why} 그래서 ${k + 1}번째 칸은 ${v ? '수놓아요' : '×로 비워요'}.` };
    }
  }
  return null;
}
/** The picture is done when the filled cells match every clue; unknown cells count as blank,
 * so the player never has to × the leftovers. Stages have one solution, so this is the goal. */
export function isSolved(clues: Clues, state: number[]): boolean {
  const cols = clues.cols.length, filled = state.map(v => v === 1 ? 1 : 0);
  return clues.rows.every((clue, y) => runs(filled.slice(y * cols, (y + 1) * cols)).join() === clue.join())
    && clues.cols.every((clue, x) => runs(clues.rows.map((_, y) => filled[y * cols + x])).join() === clue.join());
}
/** Every cell decided (thread or ×) and consistent: what the line-logic proofs reach. */
export function isComplete(clues: Clues, state: number[]): boolean {
  return state.every(v => v !== 0) && lines(clues, state).every(l => l.candidates.length === 1);
}
/** Proof trace: each move follows just one line, without branching. */
export function solveByLines(clues: Clues): Deduction[] | null {
  const state = Array(clues.rows.length * clues.cols.length).fill(0), trace: Deduction[] = [];
  while (!isComplete(clues, state)) {
    const hint = logicalHint(clues, state);
    if (!hint) return null;
    state[hint.cell] = hint.value; trace.push(hint);
  }
  return trace;
}
/** Independent row enumeration with column-prefix pruning; count up to two. */
export function countSolutions(clues: Clues): number {
  const rows = clues.rows.map(c => patterns(clues.cols.length, c));
  const cols = clues.cols.map(c => patterns(clues.rows.length, c));
  let count = 0;
  function visit(board: number[][]) {
    if (count >= 2) return;
    if (board.length === rows.length) { count++; return; }
    for (const row of rows[board.length]) {
      const next = [...board, row];
      if (cols.every((ps, x) => ps.some(p => next.every((r, y) => r[x] === p[y])))) visit(next);
    }
  }
  visit([]); return count;
}
/** Line-only fixed point (what repeated hints reach), for the stage generator.
 * Returns the marks and how many sweeps it took; any 0 left means line logic stalls. */
export function propagate(clues: Clues): { state: number[]; sweeps: number; ok: boolean } {
  const rows = clues.rows.length, cols = clues.cols.length, state = Array(rows * cols).fill(0);
  let sweeps = 0, changed = true;
  while (changed) {
    changed = false; sweeps++;
    for (const line of lines(clues, state)) {
      if (!line.candidates.length) return { state, sweeps, ok: false };
      line.cells.forEach((cell, k) => {
        if (state[cell]) return;
        const v = line.candidates[0][k];
        if (line.candidates.every(p => p[k] === v)) { state[cell] = v ? 1 : 2; changed = true; }
      });
    }
  }
  return { state, sweeps, ok: state.every(v => v) };
}
