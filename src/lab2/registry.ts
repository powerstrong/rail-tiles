import type { LabGame } from './types';

type Loader = () => Promise<unknown>;

/** Every game folder's index.ts, each in its own lazily loaded chunk. */
const LOADERS = import.meta.glob('./games/*/index.ts') as Record<string, Loader>;

/** `?labdev=1` shows hidden games (ids starting with `_`). */
export function isLabDev(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('labdev') === '1';
}

export const isHidden = (id: string) => id.startsWith('_');

const folderOf = (path: string) => /\/games\/([^/]+)\/index\.ts$/.exec(path)?.[1] ?? '';

function isGame(value: unknown): value is LabGame {
  const g = value as Partial<LabGame> | null;
  return !!g && typeof g.id === 'string' && typeof g.title === 'string' && typeof g.blurb === 'string' && typeof g.color === 'string' &&
    typeof g.emoji === 'string' && typeof g.order === 'number' && Array.isArray(g.stages) && g.stages.length > 0 && !!g.Screen &&
    g.stages.every((s) => s && typeof s.id === 'string' && typeof s.title === 'string' && typeof s.chapter === 'string') &&
    new Set(g.stages.map((s) => s.id)).size === g.stages.length;
}

/**
 * Turns loaded index modules into the sorted game list. A module whose default export is
 * not a valid LabGame, or whose id differs from its folder name, is skipped (with a warning),
 * so one broken experiment never breaks the lab.
 */
export function collectGames(modules: Record<string, unknown>, dev: boolean): LabGame[] {
  const games: LabGame[] = [];
  for (const [path, mod] of Object.entries(modules)) {
    const game = (mod as { default?: unknown } | null)?.default;
    if (!isGame(game) || game.id !== folderOf(path)) {
      if (typeof console !== 'undefined') console.warn(`[lab2] skipped ${path}: not a valid LabGame (see docs/LAB2.md)`);
      continue;
    }
    if (isHidden(game.id) && !dev) continue;
    games.push(game);
  }
  return games.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

/** Loads every game folder. A folder that fails to load is skipped. */
export async function loadLabGames(dev = isLabDev(), loaders: Record<string, Loader> = LOADERS): Promise<LabGame[]> {
  const entries = await Promise.all(
    Object.entries(loaders).map(async ([path, load]) => {
      try {
        return [path, await load()] as const;
      } catch (e) {
        console.warn(`[lab2] could not load ${path}`, e);
        return [path, null] as const;
      }
    }),
  );
  return collectGames(Object.fromEntries(entries), dev);
}

/** The folders the build found (for tests and tooling). */
export const labFolders = () => Object.keys(LOADERS).map(folderOf);
