import { describe, expect, it } from 'vitest';
import { FEEDBACK_KEY, clearFeedback, feedbackText, findFeedback, hasSeenIntro, loadFeedback, loadLabStars, markIntroSeen, recordLabClear, saveFeedback } from './storage';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
}

describe('lab2 storage', () => {
  it('keeps the best stars per stage and per game, under its own key', () => {
    const m = memory();
    recordLabClear('g', 's1', 2, m);
    recordLabClear('g', 's1', 1, m);
    recordLabClear('g', 's2', 3, m);
    recordLabClear('h', 's1', 3, m);
    expect(loadLabStars('g', m)).toEqual({ s1: 2, s2: 3 });
    expect(loadLabStars('h', m)).toEqual({ s1: 3 });
    expect([...m.data.keys()].every((k) => k.startsWith('rail-tiles:lab2:'))).toBe(true);
    expect(m.data.has('rail-tiles:progress')).toBe(false);
  });

  it('survives corrupt data and missing storage', () => {
    const m = memory();
    m.setItem('rail-tiles:lab2:progress:g', '{nope');
    m.setItem(FEEDBACK_KEY, '"x"');
    expect(loadLabStars('g', m)).toEqual({});
    expect(loadFeedback(m)).toEqual([]);
    expect(loadLabStars('g', null)).toEqual({});
    expect(() => recordLabClear('g', 's', 3, null)).not.toThrow();
    const throwing = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
    expect(loadLabStars('g', throwing)).toEqual({});
    expect(() => saveFeedback({ game: 'g', gameTitle: 'G', face: 'good' }, throwing)).not.toThrow();
  });

  it('one rating per game or game+stage, and copyable text', () => {
    const m = memory();
    saveFeedback({ game: 'g', gameTitle: '네모 퍼즐', face: 'meh', at: '2026-11-27T05:00:00Z' }, m);
    saveFeedback({ game: 'g', gameTitle: '네모 퍼즐', face: 'good', memo: '  재밌다 ', at: '2026-11-27T05:01:00Z' }, m);
    saveFeedback({ game: 'g', gameTitle: '네모 퍼즐', stage: 's1', stageTitle: '첫 판', face: 'bad', at: '2026-11-27T05:02:00Z' }, m);
    expect(loadFeedback(m)).toHaveLength(2);
    expect(findFeedback('g', undefined, m)?.face).toBe('good');
    expect(findFeedback('g', undefined, m)?.memo).toBe('재밌다');
    expect(findFeedback('g', 's1', m)?.face).toBe('bad');
    const text = feedbackText(loadFeedback(m), () => ({ s1: 3 }));
    expect(text).toContain('■ 네모 퍼즐 (g) · 깬 판 1');
    expect(text).toContain('게임 전체: 😄 재밌어요 "재밌다"');
    expect(text).toContain('첫 판: 🙁 별로예요');
    expect(text.indexOf('게임 전체')).toBeLessThan(text.indexOf('첫 판'));
    clearFeedback(m);
    expect(feedbackText(loadFeedback(m))).toBe('아직 평가가 없어요.');
  });

  it('remembers which intros were shown', () => {
    const m = memory();
    expect(hasSeenIntro('g', m)).toBe(false);
    markIntroSeen('g', m);
    markIntroSeen('g', m);
    expect(hasSeenIntro('g', m)).toBe(true);
    expect(JSON.parse(m.data.get('rail-tiles:lab2:seen')!)).toEqual(['g']);
  });
});
