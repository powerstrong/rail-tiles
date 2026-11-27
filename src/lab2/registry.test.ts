import { describe, expect, it } from 'vitest';
import { collectGames, isLabDev, labFolders, loadLabGames } from './registry';
import type { LabGame } from './types';

const fake = (id: string, order = 1, extra: Partial<LabGame> = {}): { default: LabGame } => ({
  default: { id, title: id, blurb: 'b', color: '#000', emoji: '🎲', order, stages: [{ id: 'a', title: 'A', chapter: 'c' }], Screen: {} as LabGame['Screen'], ...extra },
});

describe('lab2 registry', () => {
  it('discovers the example folder through import.meta.glob', async () => {
    expect(labFolders()).toContain('_example');
    const dev = await loadLabGames(true);
    expect(dev.map((g) => g.id)).toContain('_example');
    const players = await loadLabGames(false);
    expect(players.map((g) => g.id)).not.toContain('_example');
  });

  it('every real game folder is valid and matches its id', async () => {
    const loaded = await loadLabGames(true);
    expect(loaded.length).toBe(labFolders().length);
  });

  it('sorts by order, hides _ ids for players, skips invalid modules', () => {
    const mods = {
      './games/b/index.ts': fake('b', 2),
      './games/a/index.ts': fake('a', 2),
      './games/z/index.ts': fake('z', 1),
      './games/_x/index.ts': fake('_x', 0),
      './games/wrong/index.ts': fake('other'),
      './games/empty/index.ts': fake('empty', 1, { stages: [] }),
      './games/dup/index.ts': fake('dup', 1, { stages: [{ id: 'a', title: 'A', chapter: 'c' }, { id: 'a', title: 'B', chapter: 'c' }] }),
      './games/none/index.ts': {},
    };
    expect(collectGames(mods, false).map((g) => g.id)).toEqual(['z', 'a', 'b']);
    expect(collectGames(mods, true).map((g) => g.id)).toEqual(['_x', 'z', 'a', 'b']);
  });

  it('a folder that fails to load is skipped', async () => {
    const games = await loadLabGames(false, {
      './games/ok/index.ts': async () => fake('ok'),
      './games/bad/index.ts': async () => {
        throw new Error('boom');
      },
    });
    expect(games.map((g) => g.id)).toEqual(['ok']);
  });

  it('labdev flag', () => {
    expect(isLabDev('?labdev=1')).toBe(true);
    expect(isLabDev('?x=1&labdev=1')).toBe(true);
    expect(isLabDev('')).toBe(false);
    expect(isLabDev('?labdev=0')).toBe(false);
  });
});
