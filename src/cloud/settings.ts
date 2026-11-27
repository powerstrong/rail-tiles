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
