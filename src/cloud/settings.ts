/** Per-device helper switches for the embroidery world. Storage may be blocked: defaults then. */
export interface CloudSettings {
  /** Show a gentle mark on cells that disagree with the picture. */
  check: boolean;
  /** Fill the rest of a line with × once its filled runs match the clue. */
  autoCross: boolean;
  /** Draw empty cells as • instead of ×. */
  dot: boolean;
}
const KEY = 'rail-tiles:cloud-settings';
export const DEFAULT_SETTINGS: CloudSettings = { check: false, autoCross: false, dot: false };
export function loadSettings(): CloudSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return {
      check: raw.check === true, autoCross: raw.autoCross === true, dot: raw.dot === true,
    };
  } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(settings: CloudSettings) {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode: keep for this visit */ }
}

/** The board in progress, one stage at a time; cleared on a win or an empty board. */
export interface CloudDraft { stageId: string; marks: number[]; moves: number; hinted: boolean }
const DRAFT_KEY = 'rail-tiles:cloud-draft';
export function loadDraft(stageId: string, size: number): CloudDraft | null {
  try {
    const raw = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
    if (!raw || raw.stageId !== stageId || !Array.isArray(raw.marks) || raw.marks.length !== size) return null;
    if (!raw.marks.every((v: unknown) => v === 0 || v === 1 || v === 2)) return null;
    return { stageId, marks: raw.marks, moves: Number.isFinite(raw.moves) ? Math.max(0, raw.moves) : 0, hinted: raw.hinted === true };
  } catch { return null; }
}
export function saveDraft(draft: CloudDraft) {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* storage blocked: the board lives for this visit */ }
}
/** Drops the draft only when it belongs to this stage, so opening another stage keeps it. */
export function clearDraft(stageId: string) {
  try {
    if (JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null')?.stageId === stageId) localStorage.removeItem(DRAFT_KEY);
  } catch { /* ignore */ }
}
