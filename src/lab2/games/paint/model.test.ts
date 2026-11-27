import { describe, expect, it } from 'vitest';
import game from './index';
import { checkPour, deadEnd, estimate, hint, moves, parseBottles, pour, solve, solved, starsFor, type Puzzle } from './model';

const puzzleOf = (s: { cap: number; bottles: readonly string[] }): Puzzle => ({ cap: s.cap, bottles: parseBottles(s.bottles) });

describe('paint rules', () => {
  const p: Puzzle = { cap: 4, bottles: [[0, 1, 1], [1], [], [0, 0, 2]] };

  it('pours the whole top run as far as it fits', () => {
    expect(checkPour(p, 0, 1)).toBe('ok');
    expect(pour(p, 0, 1).bottles).toEqual([[0], [1, 1, 1], [], [0, 0, 2]]);
    const q: Puzzle = { cap: 4, bottles: [[0, 1, 1], [1, 1, 1], []] };
    expect(pour(q, 0, 1).bottles).toEqual([[0, 1], [1, 1, 1, 1], []]);
  });

  it('says why a pour is not allowed', () => {
    expect(checkPour(p, 0, 3)).toBe('color');
    expect(checkPour(p, 2, 0)).toBe('empty');
    expect(checkPour(p, 0, 0)).toBe('same');
    expect(checkPour({ cap: 2, bottles: [[0], [1, 0]] }, 0, 1)).toBe('full');
    expect(checkPour({ cap: 2, bottles: [[0, 0], []] }, 0, 1)).toBe('done');
  });

  it('is solved only when every colour is together in one full bottle', () => {
    expect(solved({ cap: 2, bottles: [[0, 0], [1, 1], []] })).toBe(true);
    expect(solved({ cap: 2, bottles: [[0], [0], [1, 1]] })).toBe(false);
    expect(solved({ cap: 2, bottles: [[0, 1], [1, 0]] })).toBe(false);
  });

  it('star thresholds', () => {
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(8, 5)).toBe(2);
    expect(starsFor(9, 5)).toBe(1);
  });

  it('hint is null when stuck', () => {
    // Both bottles full with different tops and no space: nothing can move.
    expect(hint({ cap: 2, bottles: [[0, 1], [1, 0]] })).toBeNull();
    expect(deadEnd({ cap: 2, bottles: [[0, 1], [1, 0]] })).toBe(true);
    // Moves remain but none of them can ever finish: still a dead end.
    expect(deadEnd({ cap: 2, bottles: [[0, 1], [1], [0]] })).toBe(false);
    expect(deadEnd({ cap: 3, bottles: [[0, 1, 0], [1, 0, 1], [0, 1]] })).toBe(true);
  });

  it('a stage start is never a dead end, and the solver gives up (not "dead") past its limit', () => {
    for (const s of game.stages) expect(deadEnd(puzzleOf(s))).toBe(false);
    expect(deadEnd(puzzleOf(game.stages[14]), 3)).toBe(false);
  });
});

describe('paint stages', () => {
  it('15 stages in 3 chapters of 5, getting bigger', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
    for (let i = 1; i < game.stages.length; i++) expect(game.stages[i].par).toBeGreaterThanOrEqual(game.stages[i - 1].par);
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(15);
  });

  for (const stage of game.stages) {
    it(`${stage.id} ${stage.title}: fair start, par ${stage.par} is the fewest pours and reachable`, () => {
      const p = puzzleOf(stage);
      // Every colour fills exactly one bottle, bottles fit, nothing starts done.
      const counts = new Map<number, number>();
      for (const b of p.bottles) {
        expect(b.length).toBeLessThanOrEqual(stage.cap);
        for (const c of b) counts.set(c, (counts.get(c) ?? 0) + 1);
      }
      for (const n of counts.values()) expect(n).toBe(stage.cap);
      expect(p.bottles.length).toBeGreaterThan(counts.size);
      expect(p.bottles.length).toBeLessThanOrEqual(9);
      expect(solved(p)).toBe(false);

      const r = solve(p)!;
      expect(r).not.toBeNull();
      expect(r.par).toBe(stage.par);
      // Replaying the solver path, every pour is legal and ends solved in exactly par pours.
      let q = p;
      for (const m of r.path) {
        expect(checkPour(q, m.from, m.to)).toBe('ok');
        q = pour(q, m.from, m.to);
      }
      expect(solved(q)).toBe(true);
      expect(starsFor(r.path.length, stage.par)).toBe(3);
    });
  }

  it('following hints from the start always finishes at par', () => {
    for (const stage of game.stages) {
      let q = puzzleOf(stage);
      let n = 0;
      while (!solved(q)) {
        const m = hint(q)!;
        expect(m).not.toBeNull();
        q = pour(q, m.from, m.to);
        n++;
      }
      expect(n).toBe(stage.par);
    }
  });

  it('hint recovers from a bad first move when a way out exists', () => {
    const p = puzzleOf(game.stages[4]);
    const m = moves(p)[0];
    const q = pour(p, m.from, m.to);
    const h = hint(q);
    if (h) expect(checkPour(q, h.from, h.to)).toBe('ok');
    expect(estimate(q)).toBeGreaterThanOrEqual(0);
  });
});
