import { describe, expect, it } from 'vitest';
import game from './index';
import { checkPour, deadEnd, estimate, hint, hintFor, moves, parseBottles, parseTags, pour, search, solve, solved, starLimits, starsFor, undosNeeded, type Puzzle } from './model';

const puzzleOf = (s: { cap: number; bottles: readonly string[]; tags?: string }): Puzzle => {
  const tags = parseTags(s.tags, s.bottles.length);
  return tags ? { cap: s.cap, bottles: parseBottles(s.bottles), tags } : { cap: s.cap, bottles: parseBottles(s.bottles) };
};

/** A tiny seeded random, so the random-play tests never change by themselves. */
function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
}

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

  it('star thresholds leave room for honest play, and a hint caps the stars at two', () => {
    expect(starLimits(5)).toEqual({ three: 7, two: 9 });
    expect(starLimits(21)).toEqual({ three: 26, two: 34 });
    expect(starsFor(5, 5)).toBe(3);
    expect(starsFor(7, 5)).toBe(3);
    expect(starsFor(9, 5)).toBe(2);
    expect(starsFor(10, 5)).toBe(1);
    expect(starsFor(21, 21)).toBe(3);
    expect(starsFor(26, 21)).toBe(3);
    expect(starsFor(34, 21)).toBe(2);
    expect(starsFor(35, 21)).toBe(1);
    expect(starsFor(5, 5, true)).toBe(2);
    expect(starsFor(40, 5, true)).toBe(1);
  });

  it('name-tag bottles take only their colour', () => {
    const t: Puzzle = { cap: 2, bottles: [[0, 1], [1, 0], [], []], tags: [-1, -1, 0, -1] };
    expect(checkPour(t, 0, 2)).toBe('tag');
    expect(checkPour(t, 1, 2)).toBe('ok');
    expect(checkPour(t, 0, 3)).toBe('ok');
    // The two empty bottles differ (one is tagged), so both are tried.
    expect(moves(t).filter((m) => m.from === 1).map((m) => m.to)).toEqual([2, 3]);
    expect(pour(t, 1, 2).tags).toEqual(t.tags);
    expect(solve(t)!.par).toBe(3);
    expect(parseTags('..R', 3)).toEqual([-1, -1, 0]);
    expect(parseTags(undefined, 3)).toBeUndefined();
  });

  it('counts the undos back out of a dead end', () => {
    const a: Puzzle = { cap: 3, bottles: [[0, 1, 0], [1, 0, 1], []] };
    const b = pour(a, 0, 2);
    expect(deadEnd(a)).toBe(false);
    expect(undosNeeded([a])).toBe(0);
    if (deadEnd(b)) expect(undosNeeded([a, b])).toBe(1);
    const dead: Puzzle = { cap: 3, bottles: [[0, 1, 0], [1, 0, 1], [0, 1]] };
    expect(undosNeeded([a, dead, dead])).toBe(2);
  });

  it('the hint tells "the search gave up" apart from "stuck"', () => {
    const big = puzzleOf(game.stages[game.stages.length - 1]);
    expect(hintFor(big, 3)).toBe('limit');
    expect(hintFor({ cap: 2, bottles: [[0, 1], [1, 0]] })).toBe('dead');
    expect(typeof hintFor(big)).toBe('object');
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
    expect(deadEnd(puzzleOf(game.stages[29]), 3)).toBe(false);
  });
});

describe('paint stages', () => {
  it('30 stages in 6 chapters of 5, getting bigger inside each chapter', () => {
    expect(game.stages).toHaveLength(30);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(6);
    for (const c of chapters) {
      const ch = game.stages.filter((s) => s.chapter === c);
      expect(ch).toHaveLength(5);
      for (let i = 1; i < ch.length; i++) expect(ch[i].par).toBeGreaterThanOrEqual(ch[i - 1].par);
    }
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(30);
    // Each twist has its own chapter: hidden layers in 3, name tags in 4, one empty bottle in 5.
    expect(game.stages.filter((s) => s.chapter === chapters[2]).every((s) => s.hidden)).toBe(true);
    expect(game.stages.filter((s) => s.chapter === chapters[3]).every((s) => s.tags)).toBe(true);
    expect(game.stages.filter((s) => s.chapter === chapters[4]).every((s) => s.bottles.filter((b) => !b).length === 1)).toBe(true);
  });

  it('the first two chapters are forgiving: no opening pour is a dead end', () => {
    for (const stage of game.stages.slice(0, 10)) {
      const p = puzzleOf(stage);
      for (let from = 0; from < p.bottles.length; from++) {
        for (let to = 0; to < p.bottles.length; to++) {
          if (checkPour(p, from, to) !== 'ok') continue;
          expect(deadEnd(pour(p, from, to), 200000), `${stage.id} ${from + 1}->${to + 1}`).toBe(false);
        }
      }
    }
  });

  it('the hint never says "stuck" on a state that can still finish (random play on every stage)', () => {
    const r = rng(42);
    let checked = 0;
    for (const stage of game.stages) {
      for (let run = 0; run < 6; run++) {
        let q = puzzleOf(stage);
        for (let step = 0; step < 25 && !solved(q); step++) {
          const ms = moves(q);
          if (!ms.length) break;
          const m = ms[Math.floor(r() * ms.length)];
          q = pour(q, m.from, m.to);
          const h = hintFor(q);
          const truth = search(q, 3_000_000);
          if (truth === 'dead') expect(h).toBe('dead');
          else if (truth !== 'limit' && !solved(q)) expect(h).not.toBe('dead');
          checked++;
          if (truth === 'dead') break;
        }
      }
    }
    expect(checked).toBeGreaterThan(300);
  }, 120_000);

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
      // Name tags: each tagged bottle starts empty with a real colour of this stage.
      for (const t of p.tags ?? []) if (t >= 0) expect(counts.has(t)).toBe(true);
      p.bottles.forEach((b, i) => { if ((p.tags?.[i] ?? -1) >= 0) expect(b).toHaveLength(0); });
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
    const p = puzzleOf(game.stages[23]);
    const m = moves(p)[0];
    const q = pour(p, m.from, m.to);
    const h = hint(q);
    if (h) expect(checkPour(q, h.from, h.to)).toBe('ok');
    expect(estimate(q)).toBeGreaterThanOrEqual(0);
  });
});
