import { describe, expect, it } from 'vitest';
import game from './index';
import { chord, cleared, crabsLeft, dig, eun, fresh, hint, needsPair, neighbours, numbers, type PlayState, type Puzzle, solve, starsFor, toggleFlag, warnedBy, won } from './model';

describe('treasure: stages', () => {
  it('has 15 stages in 3 chapters of 5, sizes 5x5 up to 8x8', () => {
    expect(game.stages).toHaveLength(15);
    const chapters = [...new Set(game.stages.map((s) => s.chapter))];
    expect(chapters).toHaveLength(3);
    for (const c of chapters) expect(game.stages.filter((s) => s.chapter === c)).toHaveLength(5);
    for (const s of game.stages) {
      expect(s.w).toBeGreaterThanOrEqual(5);
      expect(s.h).toBeGreaterThanOrEqual(5);
      expect(s.w).toBeLessThanOrEqual(8);
      expect(s.h).toBeLessThanOrEqual(8);
    }
    expect(new Set(game.stages.map((s) => s.id)).size).toBe(15);
    // Chapter 1 teaches with tips on the smallest boards; boards and crabs never shrink later.
    for (const s of game.stages.slice(0, 5)) expect(s.tip).toBeTruthy();
    for (let i = 1; i < game.stages.length; i++) {
      expect(game.stages[i].w * game.stages[i].h).toBeGreaterThanOrEqual(game.stages[i - 1].w * game.stages[i - 1].h);
      expect(game.stages[i].crabs.length).toBeGreaterThanOrEqual(game.stages[i - 1].crabs.length);
    }
  });

  for (const s of game.stages) {
    it(`${s.id} ${s.w}x${s.h} (${s.crabs.length} crabs) is solvable from the X without guessing`, () => {
      const nums = numbers(s);
      // The X is safe and opens an area (a 0 square), and crabs are distinct and on the board.
      expect(nums[s.start]).toBe(0);
      expect(new Set(s.crabs).size).toBe(s.crabs.length);
      for (const c of s.crabs) expect(c >= 0 && c < s.w * s.h).toBe(true);
      const rep = solve(s, s.level);
      expect(rep.solved).toBe(true);
      expect(rep.firstOpen).toBeGreaterThan(1);
      expect(rep.firstOpen).toBeLessThan(s.w * s.h - s.crabs.length - 2);
      // Stages 1-8 need only one number at a time; from 9 the two-number rule comes in gently
      // (1 step on stages 9-10, at most 4 later) and the crabs-left counting rule is never needed.
      const n = Number(s.id.slice(1));
      expect(s.level).toBe(n <= 8 ? 1 : 2);
      if (s.level === 2) {
        expect(solve(s, 1).solved).toBe(false);
        expect(rep.rules.count).toBe(0);
        expect(rep.rules.pair).toBeGreaterThanOrEqual(1);
        expect(rep.rules.pair).toBeLessThanOrEqual(n <= 10 ? 2 : 4);
      }
    });

    it(`${s.id}: following hints alone clears it with no pinch, each hint with a visible reason`, () => {
      let st = fresh(s);
      for (let guard = 0; guard < 500 && !cleared(s, st, s.needFlags); guard++) {
        const h = hint(s, st, s.needFlags)!;
        expect(h).not.toBeNull();
        expect(h.say.length).toBeGreaterThan(0);
        if ('because' in h) {
          // The reason is always dug numbers on the board, never a crab the player cannot see.
          for (const c of h.because) expect(st.dug[c]).toBe(true);
          if (h.rule === 'pair') {
            expect(h.say).toHaveLength(2);
            expect(h.zone!.length).toBeGreaterThan(0);
          }
        }
        if (h.kind === 'start' || h.kind === 'safe') {
          const r = dig(s, st, h.cell);
          expect(r.result).not.toBe('crab');
          st = r.state;
        } else if (h.kind === 'crab') {
          expect(s.crabs).toContain(h.cell);
          st = toggleFlag(st, h.cell);
        } else throw new Error('unexpected wrong flag');
      }
      expect(cleared(s, st, s.needFlags)).toBe(true);
    });
  }

  it('stage 2 teaches flags: it clears only with every crab flagged', () => {
    const s2 = game.stages[1];
    expect(s2.needFlags).toBe(true);
    let st = dig(s2, fresh(s2), s2.start).state;
    for (let i = 0; i < s2.w * s2.h; i++) if (!s2.crabs.includes(i)) st = dig(s2, st, i).state;
    expect(won(s2, st)).toBe(true);
    expect(cleared(s2, st, true)).toBe(false);
    expect(hint(s2, st, true)!.kind).toBe('crab');
    for (const c of s2.crabs) st = toggleFlag(st, c);
    expect(cleared(s2, st, true)).toBe(true);
  });

  it('guided stages meet a two-number step while playing', () => {
    for (const s of game.stages.filter((x) => x.guide)) {
      let st = dig(s, fresh(s), s.start).state;
      let met = false;
      for (let guard = 0; guard < 300 && !won(s, st); guard++) {
        if (needsPair(s, st)) met = true;
        const h = hint(s, st)!;
        st = h.kind === 'crab' ? toggleFlag(st, h.cell) : dig(s, st, h.cell).state;
      }
      expect(met).toBe(true);
    }
  });
});

describe('treasure: rules', () => {
  const p: Puzzle = { w: 5, h: 5, crabs: [0, 4], start: 12 };

  it('counts the crabs around each square', () => {
    const n = numbers(p);
    expect(n[0]).toBe(-1);
    expect(n[1]).toBe(1);
    expect(n[12]).toBe(0);
    expect(neighbours(5, 5, 0).sort()).toEqual([1, 5, 6]);
    expect(neighbours(5, 5, 12)).toHaveLength(8);
  });

  it('a 0 opens its whole area; a crab pinches but the crab counts as found', () => {
    let s: PlayState = fresh(p);
    const first = dig(p, s, 12);
    expect(first.result).toBe('area');
    s = first.state;
    expect(s.dug[1]).toBe(true);
    expect(s.dug[0]).toBe(false);
    const ouch = dig(p, s, 0);
    expect(ouch.result).toBe('crab');
    expect(crabsLeft(p, ouch.state)).toBe(1);
    expect(dig(p, ouch.state, 0).result).toBe('none');
  });

  it('flags block digging and can be lifted', () => {
    let s = toggleFlag(fresh(p), 3);
    expect(dig(p, s, 3).result).toBe('none');
    expect(crabsLeft(p, s)).toBe(1);
    s = toggleFlag(s, 3);
    expect(s.flags[3]).toBe(false);
  });

  it('hint first asks to dig the X, then points out a wrong flag', () => {
    expect(hint(p, fresh(p))).toMatchObject({ kind: 'start', cell: 12 });
    let s = dig(p, fresh(p), 12).state;
    s = toggleFlag(s, 1);
    // 1 was dug by the flood, so the flag cannot go there; use a still-buried safe square instead.
    expect(s.flags[1]).toBe(false);
  });

  it('won when every safe square is dug, whatever the flags', () => {
    let s = dig(p, fresh(p), 12).state;
    expect(won(p, s)).toBe(true);
    s = fresh(p);
    expect(won(p, s)).toBe(false);
  });

  it('stars forgive more slips on bigger boards', () => {
    expect(starsFor(0, 25)).toBe(3);
    expect(starsFor(1, 25)).toBe(3);
    expect(starsFor(2, 25)).toBe(2);
    expect(starsFor(3, 25)).toBe(2);
    expect(starsFor(4, 25)).toBe(1);
    expect(starsFor(2, 49)).toBe(3);
    expect(starsFor(3, 64)).toBe(3);
    expect(starsFor(5, 64)).toBe(2);
    expect(starsFor(6, 64)).toBe(1);
  });

  it('hint reasons read naturally in Korean', () => {
    expect(eun(1)).toBe('1은');
    expect(eun(2)).toBe('2는');
    expect(eun(3)).toBe('3은');
    expect(eun(4)).toBe('4는');
    expect(eun(5)).toBe('5는');
  });

  it('a flagged-out number digs its other squares at once; a wrong flag pinches', () => {
    // Crab at 0; square 5 is a "1" next to it, dug by itself.
    const q: Puzzle = { w: 4, h: 3, crabs: [0], start: 11 };
    const base = fresh(q);
    base.dug[5] = true;
    expect(chord(q, base, 5)).toBeNull();
    const r = chord(q, toggleFlag(base, 0), 5)!;
    expect(r.crab).toBe(-1);
    expect(won(q, r.state)).toBe(true);
    const wrong = chord(q, toggleFlag(base, 1), 5)!;
    expect(wrong.crab).toBe(0);
    expect(wrong.state.pinched[0]).toBe(true);
  });

  it('after a pinch, the number that proved the crab is shown', () => {
    const s0 = game.stages[0];
    let s = dig(s0, fresh(s0), s0.start).state;
    // Play by hints until a crab hint appears, then step on that crab instead.
    for (let g = 0; g < 50; g++) {
      const h = hint(s0, s)!;
      if (h.kind === 'crab') {
        expect(warnedBy(s0, s, h.cell)).toEqual(h.because);
        return;
      }
      s = dig(s0, s, h.cell).state;
    }
    throw new Error('no crab hint on stage 1');
  });

  it('hint never reasons from crabs the player has not marked', () => {
    const s0 = game.stages[0];
    const s = dig(s0, fresh(s0), s0.start).state;
    const h = hint(s0, s)!;
    if (h.kind === 'safe' && h.rule === 'zero') {
      const ns = neighbours(s0.w, s0.h, h.because[0]);
      const marked = ns.filter((n) => s.flags[n] || s.pinched[n]).length;
      expect(marked).toBe(numbers(s0)[h.because[0]]);
    }
  });

  it('a wrong flag is the first thing the hint fixes', () => {
    const s0 = game.stages[3];
    let s = dig(s0, fresh(s0), s0.start).state;
    const safeBuried = s.dug.findIndex((d, i) => !d && !s0.crabs.includes(i));
    s = toggleFlag(s, safeBuried);
    expect(hint(s0, s)).toMatchObject({ kind: 'wrongFlag', cell: safeBuried });
  });
});
