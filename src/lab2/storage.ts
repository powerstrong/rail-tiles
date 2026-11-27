import type { LabStars } from './types';

/** Lab progress and ratings live under their own keys; official world progress is never touched. */
export const PROGRESS_PREFIX = 'rail-tiles:lab2:progress:';
export const FEEDBACK_KEY = 'rail-tiles:lab2:feedback';
export const SEEN_KEY = 'rail-tiles:lab2:seen';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function readJson(storage: StorageLike | null, key: string): unknown {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(storage: StorageLike | null, key: string, value: unknown) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    /* Private mode or full storage: the lab still plays, it just forgets. */
  }
}

const isStars = (v: unknown): v is LabStars => v === 1 || v === 2 || v === 3;

/** Best stars per stage id for one lab game. Never throws. */
export function loadLabStars(gameId: string, storage: StorageLike | null = defaultStorage()): Record<string, LabStars> {
  const data = readJson(storage, PROGRESS_PREFIX + gameId) as { stars?: unknown } | null;
  const out: Record<string, LabStars> = {};
  if (data && typeof data.stars === 'object' && data.stars) for (const [id, v] of Object.entries(data.stars)) if (isStars(v)) out[id] = v;
  return out;
}

/** Records a clear, keeping the best stars. Returns the new star map. */
export function recordLabClear(gameId: string, stageId: string, stars: LabStars, storage: StorageLike | null = defaultStorage()): Record<string, LabStars> {
  const all = loadLabStars(gameId, storage);
  if ((all[stageId] ?? 0) < stars) all[stageId] = stars;
  writeJson(storage, PROGRESS_PREFIX + gameId, { v: 1, stars: all });
  return all;
}

// ---------------------------------------------------------------- feedback

export type Face = 'good' | 'meh' | 'bad';
export const FACES: { id: Face; emoji: string; label: string }[] = [
  { id: 'good', emoji: '😄', label: '재밌어요' },
  { id: 'meh', emoji: '😐', label: '그냥 그래요' },
  { id: 'bad', emoji: '🙁', label: '별로예요' },
];

export interface FeedbackEntry {
  game: string;
  gameTitle: string;
  /** Empty when the rating is for the whole game (from the game card). */
  stage?: string;
  stageTitle?: string;
  face: Face;
  memo?: string;
  /** ISO time of the last change. */
  at: string;
}

const isFace = (v: unknown): v is Face => v === 'good' || v === 'meh' || v === 'bad';

export function loadFeedback(storage: StorageLike | null = defaultStorage()): FeedbackEntry[] {
  const data = readJson(storage, FEEDBACK_KEY);
  if (!Array.isArray(data)) return [];
  return data.filter((e): e is FeedbackEntry => !!e && typeof e.game === 'string' && typeof e.gameTitle === 'string' && isFace(e.face) && typeof e.at === 'string');
}

const same = (e: FeedbackEntry, game: string, stage?: string) => e.game === game && (e.stage ?? '') === (stage ?? '');

export function findFeedback(game: string, stage?: string, storage: StorageLike | null = defaultStorage()): FeedbackEntry | undefined {
  return loadFeedback(storage).find((e) => same(e, game, stage));
}

/** One rating per game (or per game + stage): a new face or memo replaces the old one. */
export function saveFeedback(entry: Omit<FeedbackEntry, 'at'> & { at?: string }, storage: StorageLike | null = defaultStorage()): FeedbackEntry {
  const full: FeedbackEntry = { ...entry, memo: entry.memo?.trim() || undefined, at: entry.at ?? new Date().toISOString() };
  const rest = loadFeedback(storage).filter((e) => !same(e, full.game, full.stage));
  writeJson(storage, FEEDBACK_KEY, [...rest, full]);
  return full;
}

export function clearFeedback(storage: StorageLike | null = defaultStorage()) {
  writeJson(storage, FEEDBACK_KEY, []);
}

const pad = (n: number) => String(n).padStart(2, '0');
function when(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Plain text for the parent to paste to Claude, grouped by game. */
export function feedbackText(entries: FeedbackEntry[], stars: (game: string) => Record<string, LabStars> = () => ({})): string {
  if (!entries.length) return '아직 평가가 없어요.';
  const games = [...new Set(entries.map((e) => e.game))];
  const lines = ['[레일 타일즈 실험실 평가]'];
  for (const g of games) {
    const mine = entries.filter((e) => e.game === g).sort((a, b) => (a.stage ? 1 : 0) - (b.stage ? 1 : 0) || a.at.localeCompare(b.at));
    const cleared = Object.keys(stars(g)).length;
    lines.push('', `■ ${mine[0].gameTitle} (${g}) · 깬 판 ${cleared}`);
    for (const e of mine) {
      const face = FACES.find((f) => f.id === e.face)!;
      const where = e.stage ? `${e.stageTitle ?? e.stage}` : '게임 전체';
      lines.push(`- ${where}: ${face.emoji} ${face.label}${e.memo ? ` "${e.memo}"` : ''} (${when(e.at)})`);
    }
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------- intro seen

export function hasSeenIntro(game: string, storage: StorageLike | null = defaultStorage()): boolean {
  const data = readJson(storage, SEEN_KEY);
  return Array.isArray(data) && data.includes(game);
}

export function markIntroSeen(game: string, storage: StorageLike | null = defaultStorage()) {
  const data = readJson(storage, SEEN_KEY);
  const list = Array.isArray(data) ? data.filter((x): x is string => typeof x === 'string') : [];
  if (!list.includes(game)) writeJson(storage, SEEN_KEY, [...list, game]);
}
