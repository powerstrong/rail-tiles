import { describe, expect, it } from 'vitest';
import { LOOK_ITEMS } from './ui/look';
import { isUnlocked } from './ui/StageSelect';
import { WORLDS, type World, openedNote, stageCards, worldById } from './worlds';

const ownerOf = (stageId: string | undefined) => WORLDS.find((w) => w.stages.some((s) => s.id === stageId));

// [stage count, world gate, daily gate, daily prefix, bonus count]. Include every
// course as well as the 15 map stations, so an accidentally dropped entry fails.
const EXPECTED: Record<string, readonly [number, string | null, string | null, string | null, number]> = {
  train: [40, null, 'first-passenger', 'daily-', 0],
  twins: [30, null, null, null, 0],
  bee: [50, null, null, null, 0],
  flow: [30, null, null, null, 0],
  pieces: [30, null, null, null, 0],
  coral: [30, null, null, null, 0],
  balance: [30, null, null, null, 0],
  cloud: [100, null, null, null, 0],
  memory: [30, null, null, null, 0],
  ice: [30, 'last-run', 'ice-snow-pile', 'ice-daily-', 0],
  machine: [30, 'ice-big-adventure', null, null, 3],
  volcano: [30, 'mc-boss-1', null, null, 3],
  train2: [20, 'last-run', null, null, 0],
  depot: [30, 't2-boss-1', 'dp-water-tower', 'depot-daily-', 3],
  space: [30, 't2-boss-1', 'sp-wormhole', 'space-daily-', 3],
  clock: [30, 'sp-boss-1', 'ck-lever', 'clock-daily-', 3],
};

describe('world registry', () => {
  it('registers all 570 stages and 15 stations, keeping the device course inside train', () => {
    expect(Object.fromEntries(WORLDS.map(w => [w.id, w.stages.length])))
      .toEqual(Object.fromEntries(Object.entries(EXPECTED).map(([id, spec]) => [id, spec[0]])));
    expect(WORLDS.reduce((n, w) => n + w.stages.length, 0)).toBe(570);
    expect(WORLDS.filter(w => !w.routeOf)).toHaveLength(15);
    expect(WORLDS.filter(w => w.routeOf).map(w => [w.id, w.routeOf])).toEqual([['train2', 'train']]);
    expect(WORLDS.filter(w => !w.unlockAfter).map(w => w.id).sort())
      .toEqual(['train', 'twins', 'bee', 'flow', 'pieces', 'coral', 'balance', 'cloud', 'memory'].sort());
  });

  it('has unique world ids', () => {
    expect(new Set(WORLDS.map((w) => w.id)).size).toBe(WORLDS.length);
  });

  it('never gives two stages the same id, in any world (stars and unlocks are stored by id)', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const w of WORLDS) {
      for (const s of w.stages) {
        const other = seen.get(s.id);
        if (other) dupes.push(`${s.id} (${other} and ${w.id})`);
        seen.set(s.id, w.id);
      }
    }
    expect(dupes).toEqual([]);
  });

  it('keeps daily puzzle ids apart from stage ids and from each other (streaks count ids by prefix)', () => {
    const prefixes = WORLDS.flatMap((w) => (w.daily ? [w.daily.prefix] : []));
    for (const p of prefixes) {
      for (const q of prefixes) if (p !== q) expect(q.startsWith(p), `${q} starts with ${p}`).toBe(false);
      for (const w of WORLDS) for (const s of w.stages) expect(s.id.startsWith(p), `${s.id} looks like a ${p} daily puzzle`).toBe(false);
    }
    expect(new Set(prefixes).size).toBe(prefixes.length);
  });

  it('opens every world after the boss of the first chapter of the world before it', () => {
    for (const w of WORLDS) {
      if (!w.unlockAfter) continue;
      const before = ownerOf(w.unlockAfter)!;
      expect(w.unlockAfter, w.title).toBe(before.stages[before.chapters[0].count - 1].id);
    }
  });

  it('lets a new player reach any world within 30 stages', () => {
    // The stages up to the gate (bonuses can be skipped), plus whatever opens the gate's own world.
    const toOpen = (w: World): number => {
      if (!w.unlockAfter) return 0;
      const owner = ownerOf(w.unlockAfter)!;
      const i = owner.stages.findIndex((s) => s.id === w.unlockAfter);
      return toOpen(owner) + stageCards(owner).slice(0, i + 1).filter((c, k) => k === i || !c.bonus).length;
    };
    for (const w of WORLDS) expect(toOpen(w), w.title).toBeLessThanOrEqual(30);
  });

  it('names the worlds a stage opens on its clear card, until the player has been there', () => {
    const fresh = { stars: {}, stories: [] };
    expect(openedNote('last-run', fresh)).toBe('🚂 새 정거장이 열렸어요! 펭귄 얼음 나라 · 들꽃 장치 노선');
    // Seen the arrival story, or played a stage there: no longer new.
    expect(openedNote('last-run', { stars: {}, stories: ['ice'] })).toBe('🚂 새 정거장이 열렸어요! 들꽃 장치 노선');
    const ice1 = worldById('ice')!.stages[0].id;
    expect(openedNote('last-run', { stars: { [ice1]: 1 }, stories: [] })).toBe('🚂 새 정거장이 열렸어요! 들꽃 장치 노선');
    expect(openedNote('last-run', { stars: { [ice1]: 1 }, stories: ['train2'] })).toBeUndefined();
    // A stage that opens no world.
    expect(openedNote('first-passenger', fresh)).toBeUndefined();
  });

  it('never opens a world later than it used to (players opened worlds by the old rules)', () => {
    /** Every player who has cleared stage `a` has cleared stage `b` too. */
    const implies = (a: string, b: string): boolean => {
      const w = ownerOf(a);
      if (!w) return false;
      const at = (id: string) => w.stages.findIndex((s) => s.id === id);
      // Stages open in order, and only bonus stages can be skipped on the way.
      if (at(b) >= 0 && at(b) <= at(a) && !stageCards(w)[at(b)].bonus) return true;
      return !!w.unlockAfter && implies(w.unlockAfter, b);
    };
    const formerGates: Record<string, string[]> = {
      ice: ['last-delivery'],
      machine: ['ice-conquer'],
      volcano: ['mc-final-boss'],
      train2: ['last-delivery'],
      depot: ['t2-final-boss'],
      // It once followed the depot.
      space: ['dp-final-boss', 't2-final-boss'],
      clock: ['sp-final-boss'],
    };
    for (const [id, gates] of Object.entries(formerGates)) {
      for (const old of gates) expect(implies(old, worldById(id)!.unlockAfter!), `${id} after ${old}`).toBe(true);
    }
  });

  it('lets every world be opened by playing from the start', () => {
    const open = new Set(WORLDS.filter((w) => !w.unlockAfter).map((w) => w.id));
    for (let grew = true; grew; ) {
      grew = false;
      for (const w of WORLDS) {
        const owner = ownerOf(w.unlockAfter);
        if (!open.has(w.id) && owner && open.has(owner.id)) {
          open.add(w.id);
          grew = true;
        }
      }
    }
    expect([...open].sort()).toEqual(WORLDS.map((w) => w.id).sort());
  });

  it('keeps the shipped unlock rules (players already opened worlds by them)', () => {
    const rules = Object.fromEntries(WORLDS.map((w) => [w.id, [w.unlockAfter ?? null, w.daily?.unlockAfter ?? null, w.daily?.prefix ?? null]]));
    expect(rules).toEqual(Object.fromEntries(Object.entries(EXPECTED).map(([id, spec]) => [id, spec.slice(1, 4)])));
  });

  it('lets every garage item be unlocked with the stars of the regular stages', () => {
    const most = WORLDS.reduce((sum, w) => sum + w.stages.length * 3, 0);
    for (const item of LOOK_ITEMS) expect(item.stars, item.id).toBeLessThanOrEqual(most);
    // Every slot's items get dearer in order, so a later item never comes before an earlier one.
    for (const slot of ['body', 'roof', 'smoke', 'deco']) {
      const stars = LOOK_ITEMS.filter((i) => i.slot === slot).map((i) => i.stars);
      expect(stars, slot).toEqual([...stars].sort((a, b) => a - b));
    }
  });

  it('marks the bonus stages each world has', () => {
    const bonuses = Object.fromEntries(WORLDS.map((w) => [w.id, stageCards(w).filter((c) => c.bonus).length]));
    expect(bonuses).toEqual(Object.fromEntries(Object.entries(EXPECTED).map(([id, spec]) => [id, spec[4]])));
  });

  for (const w of WORLDS) {
    describe(w.title, () => {
      it('has chapters that cover its stages in order', () => {
        let next = 0;
        for (const ch of w.chapters) {
          expect(ch.start).toBe(next);
          expect(ch.count).toBeGreaterThan(0);
          next += ch.count;
        }
        expect(next).toBe(w.stages.length);
      });

      it('opens after a stage of another world, and its daily puzzle after one of its own', () => {
        if (w.unlockAfter) {
          const owner = ownerOf(w.unlockAfter);
          expect(owner, `${w.unlockAfter} is not a stage`).toBeDefined();
          expect(owner?.id).not.toBe(w.id);
          expect(w.lockNote).toBeTruthy();
        }
        if (w.daily) expect(ownerOf(w.daily.unlockAfter)?.id).toBe(w.id);
      });

      it('has intro cards only for its own stages', () => {
        const ids = new Set(w.stages.map((s) => s.id));
        for (const id of Object.keys(w.intros ?? {})) expect(ids.has(id), id).toBe(true);
      });

      it('keeps bonus stages inside a chapter: never first, never the boss, never two in a row', () => {
        const cards = stageCards(w);
        for (const ch of w.chapters) {
          for (let k = 0; k < ch.count; k++) {
            const card = cards[ch.start + k];
            if (!card.bonus) continue;
            expect(k, card.id).toBeGreaterThan(0);
            expect(k, card.id).toBeLessThan(ch.count - 1);
            expect(cards[ch.start + k - 1].bonus, card.id).toBe(false);
          }
        }
      });
    });
  }
});

describe('stage unlocks', () => {
  it('opens the stage after a bonus once the stage before the bonus is cleared', () => {
    const cards = stageCards(worldById('machine')!);
    const bonus = cards.findIndex((c) => c.bonus);
    const cleared = new Set(cards.slice(0, bonus).map((c) => c.id));
    expect(isUnlocked(cards, cleared, bonus)).toBe(true);
    expect(isUnlocked(cards, cleared, bonus + 1)).toBe(true);
    expect(isUnlocked(cards, cleared, bonus + 2)).toBe(false);
  });

  it('keeps a normal stage in the way', () => {
    const cards = stageCards(worldById('ice')!);
    const cleared = new Set([cards[0].id]);
    expect(isUnlocked(cards, cleared, 1)).toBe(true);
    expect(isUnlocked(cards, cleared, 2)).toBe(false);
  });

  it('keeps cleared stages open, so a stage added later never locks old progress', () => {
    const cards = [
      { id: 'a', title: 'a' },
      { id: 'added-later', title: 'new' },
      { id: 'b', title: 'b' },
      { id: 'c', title: 'c' },
    ];
    const cleared = new Set(['a', 'b']);
    expect(isUnlocked(cards, cleared, 1)).toBe(true);
    expect(isUnlocked(cards, cleared, 2)).toBe(true);
    expect(isUnlocked(cards, cleared, 3)).toBe(true);
  });
});

describe('device course integration', () => {
  it('keeps train2 saves and t2-boss-1 unlocks while presenting the course inside Wildflower', () => {
    const course = worldById('train2')!;
    expect(course.routeOf).toBe('train');
    expect(course.stages).toHaveLength(20);
    expect(course.stages[3].id).toBe('t2-boss-1');
    expect(worldById('depot')!.unlockAfter).toBe('t2-boss-1');
    expect(worldById('space')!.unlockAfter).toBe('t2-boss-1');
  });
});
