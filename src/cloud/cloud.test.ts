import { describe, it, expect } from 'vitest';
import proofs from './proofs.generated.json';
import { CLOUD_CHAPTERS, CLOUD_STAGES, parFor, revealName } from './stages';
import legacy from './patterns.json';
import { THREAD_COLORS } from './pictures';
import { threadColor } from './Artwork';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';
import { cluesOf, countSolutions, isComplete, isSolved, lineName, lines, logicalHint, patterns, solveByLines } from './model';
import { loadProgress, recordClear, saveProgress } from '../storage';
import { starsFor } from '../engine/stars';
import { worldById } from '../worlds';
import { continueTarget } from '../continue';
import { isUnlocked } from '../ui/StageSelect';

describe('cloud line logic', () => {
  it('separates groups and explicit emptiness from uncertainty', () => {
    expect(patterns(4, [2, 1])).toEqual([[1, 1, 0, 1]]);
    expect(patterns(4, [2, 1], [0, 0, 1, 0])).toEqual([]);
    expect(patterns(3, [])).toEqual([[0, 0, 0]]);
    expect(patterns(5, [3])).toHaveLength(3);
    const hint = logicalHint({ rows: [[3]], cols: [[], [1], [1], [1], []] }, Array(5).fill(0))!;
    expect(hint.cell).toBe(2); expect(hint.value).toBe(1);
    expect(hint.reason).toContain('3가지');
  });
  it('never guesses when no line forces a cell, even if there might be a solution', () => {
    const clues = { rows: [[1], [1]], cols: [[1], [1]] };
    expect(logicalHint(clues, [0, 0, 0, 0])).toBeNull();
    expect(solveByLines(clues)).toBeNull(); expect(countSolutions(clues)).toBe(2);
    expect(logicalHint(clues, [1, 1, 0, 0])).toBeNull();
  });
  it('requires × for empty cells and derives completion from clues', () => {
    const clues = cluesOf([1, 0], 1, 2);
    expect(isComplete(clues, [1, 0])).toBe(false);
    expect(isComplete(clues, [1, 2])).toBe(true);
    expect(isComplete(clues, [1, 1])).toBe(false);
  });
  it('counts a picture as solved once the painted cells match, without × on the rest', () => {
    const clues = cluesOf([1, 0, 0, 1], 2, 2);
    expect(isSolved(clues, [1, 0, 0, 1])).toBe(true);
    expect(isSolved(clues, [1, 2, 0, 1])).toBe(true);
    expect(isSolved(clues, [1, 1, 0, 1])).toBe(false);
    expect(isSolved(clues, [1, 0, 0, 0])).toBe(false);
  });
  it('names lines for children and gives par room that grows with the board', () => {
    expect(lineName({ axis: 'row', index: 2 })).toBe('가로 3번째 줄');
    expect(lineName({ axis: 'col', index: 0 })).toBe('세로 1번째 줄');
    expect(parFor([1, 0, 1, 0])).toBe(4);
    expect(parFor(Array(100).fill(1).map((_, i) => i % 2))).toBe(55);
  });
});
for (const stage of CLOUD_STAGES) describe(`cloud ${stage.number}: ${stage.title}`, () => {
  it('has exactly one solution, independently enumerated by rows and columns', () => {
    expect(countSolutions(stage.clues)).toBe(1);
  });
  it('replays the generated solution with a valid one-line proof for every mark', () => {
    const state = Array(stage.rows * stage.cols).fill(0);
    const proof = proofs.stages.find(p => p.id === stage.id)!;
    expect(proof.solution).toHaveLength(stage.rows * stage.cols);
    for (const step of proof.solution) {
      const line = lines(stage.clues, state).find(l => l.axis === step.axis && l.index === step.line)!;
      const k = line.cells.indexOf(step.cell);
      expect(k).toBeGreaterThanOrEqual(0);
      expect(line.candidates.length).toBe(step.candidates);
      expect(line.candidates.every(p => p[k] === (step.value === 1 ? 1 : 0))).toBe(true);
      expect(state[step.cell]).toBe(0); state[step.cell] = step.value;
    }
    expect(isComplete(stage.clues, state)).toBe(true);
    expect(state.map(v => v === 1 ? 1 : 0)).toEqual(stage.goal);
  });
  it('also finishes by repeatedly following the actual hint selector, with no artwork access', () => {
    const trace = solveByLines(stage.clues)!;
    expect(trace).toHaveLength(stage.rows * stage.cols);
    const state = Array(stage.rows * stage.cols).fill(0);
    for (const step of trace) { state[step.cell] = step.value; expect(step.reason.length).toBeGreaterThan(20); }
    expect(isComplete(stage.clues, state)).toBe(true);
  });
});
it('opens immediately and keeps legacy stamps, stars, sequential unlock and continue', () => {
  const w = worldById('cloud')!;
  expect(w.unlockAfter).toBeUndefined(); expect(w.stages).toHaveLength(100);
  const values = new Map<string, string>();
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v); } };
  values.set('rail-tiles-lab-v1', JSON.stringify({ schemaVersion: 1, completed: { 'lab-v1-cloud-11': true } }));
  let progress = loadProgress(storage);
  expect(progress.stars['lab-v1-cloud-11']).toBe(1);
  progress = { ...recordClear(progress, CLOUD_STAGES[0].id, 3), last: { world: 'cloud', stage: CLOUD_STAGES[0].id } };
  saveProgress(progress, storage);
  expect(loadProgress(storage).stars[CLOUD_STAGES[0].id]).toBe(3);
  expect(continueTarget(progress)?.world.id).toBe('cloud');
  expect(continueTarget(progress)?.index).toBe(1);
  expect(isUnlocked(w.stages, new Set([CLOUD_STAGES[0].id]), 1)).toBe(true);
  expect(isUnlocked(w.stages, new Set(), 1)).toBe(false);
  expect(starsFor(36, 36, true)).toBe(2);
  expect(starsFor(36, 36, false)).toBe(3);
  expect(starsFor(39, 36, false)).toBe(1);
});

describe('cloud picture chapters', () => {
  it('keeps the first 30 lessons, ids and order exactly', () => {
    expect(CLOUD_STAGES.slice(0, 30).map(s => [s.id, s.title, s.goal.join('')])).toEqual(legacy.map(s => [s.id, s.title, s.goal.join('')]));
    expect(CLOUD_STAGES.map(s => s.number)).toEqual(CLOUD_STAGES.map((_, i) => i + 1));
    expect(new Set(CLOUD_STAGES.map(s => s.id)).size).toBe(100);
  });
  it('groups ten chapters of ten that grow from 7 to 10 cells, never wider than 10', () => {
    expect(CLOUD_CHAPTERS.map(c => [c.start, c.count])).toEqual(Array.from({ length: 10 }, (_, i) => [i * 10, 10]));
    for (const s of CLOUD_STAGES.slice(30)) { expect(s.cols).toBeLessThanOrEqual(10); expect(s.rows).toBeLessThanOrEqual(10); }
    const biggest = (c: number) => Math.max(...CLOUD_STAGES.slice(c * 10, c * 10 + 10).map(s => Math.max(s.rows, s.cols)));
    expect([3, 4, 5, 6, 7, 8, 9].map(biggest)).toEqual([9, 10, 10, 9, 10, 10, 10]);
    expect(CLOUD_STAGES.slice(70).filter(s => s.rows * s.cols >= 90).length).toBeGreaterThanOrEqual(15);
  });
  it('orders each picture chapter gently, with the hardest picture as its boss', () => {
    for (let c = 3; c < 10; c++) {
      const d = CLOUD_STAGES.slice(c * 10, c * 10 + 10).map(s => s.difficulty!);
      expect(d).toEqual([...d].sort((a, b) => a - b));
    }
  });
  it('hides each picture name behind a riddle until it is revealed, with its own colours', () => {
    for (const s of CLOUD_STAGES.slice(30)) {
      expect(s.answer).toBeTruthy(); expect(s.title).not.toContain(s.answer!);
      expect(revealName(s)).toBe(s.answer);
      expect(s.colors).toHaveLength(s.rows * s.cols);
      s.goal.forEach((v, i) => {
        expect(s.colors![i] === '.').toBe(v === 0);
        if (v) expect(threadColor(s, i)).toBe(THREAD_COLORS[s.colors![i]]);
      });
    }
    expect(revealName(CLOUD_STAGES[0])).toBe(CLOUD_STAGES[0].title);
    expect(threadColor(CLOUD_STAGES[0], 0)).toBe('#537ead');
  });
});
describe('cloud helper settings', () => {
  it('default to off and survive blocked or broken storage', () => {
    const store = new Map<string, string>();
    const original = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } } });
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    saveSettings({ check: true, autoCross: true, dot: false });
    expect(loadSettings()).toEqual({ check: true, autoCross: true, dot: false });
    store.set('rail-tiles:cloud-settings', '{broken');
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => { throw Error('blocked'); }, setItem: () => { throw Error('blocked'); } } });
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original });
  });
});
