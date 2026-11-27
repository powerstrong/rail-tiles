import type { CSSProperties, ReactNode } from 'react';

/**
 * The play layout every lab game should use inside its Screen. It fills the space under the
 * lab's header with no page scroll:
 *  - phones (portrait): status line, then the board as large as fits, then the controls row;
 *  - wide screens (unfolded Fold, landscape): the board on the left, status and controls beside it.
 * `aspect` is the board's width / height (e.g. cols / rows) so it can grow to the largest size that fits.
 */
export function LabLayout({ board, controls, status, aspect = 1 }: { board: ReactNode; controls?: ReactNode; status?: ReactNode; aspect?: number }) {
  return (
    <div className="lab2-layout">
      <div className="lab2-status" aria-live="polite">{status}</div>
      <div className="lab2-board">
        <div className="lab2-board-fit" style={{ '--aspect': aspect } as CSSProperties}>
          {board}
        </div>
      </div>
      <div className="lab2-controls">{controls}</div>
    </div>
  );
}

/** A move control (undo / reset / hint / mode): an icon over a short label, at least 48px tall. */
export function LabTool({ icon, label, onClick, disabled, pressed }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button className="lab2-tool" onClick={onClick} disabled={disabled} aria-pressed={pressed} aria-label={label}>
      <span className="lab2-tool-icon" aria-hidden>{icon}</span>
      <span className="lab2-tool-label">{label}</span>
    </button>
  );
}
