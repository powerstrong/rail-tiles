import { Icon, type IconName } from '../ui/primitives/Icon';
import { useRef, type CSSProperties, type ReactNode } from 'react';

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

const toolIcons: Record<string, IconName> = { 되돌리기: 'undo', 다시: 'reset', 힌트: 'hint' };

/**
 * A move control (undo / reset / hint / mode): an icon over a short label, at least 48px tall.
 * A finger tap fires on pointerup: after a fast swipe on a board, Chrome on Android can treat the
 * next tap as "stop the fling" and send no click at all, so the first 되돌리기 tap did nothing.
 * Mouse and keyboard still use the click.
 */
export function LabTool({ icon, label, onClick, disabled, pressed }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  const symbol = toolIcons[label];
  const down = useRef(-1);
  const fired = useRef(-Infinity);
  return (
    <button
      className="lab2-tool"
      onClick={() => {
        if (performance.now() - fired.current < 800) return; // already done on pointerup
        onClick();
      }}
      onPointerDown={(e) => {
        down.current = e.pointerType === 'mouse' ? -1 : e.pointerId;
      }}
      onPointerUp={(e) => {
        if (down.current !== e.pointerId) return;
        down.current = -1;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
        fired.current = performance.now();
        onClick();
      }}
      onPointerCancel={() => {
        down.current = -1;
      }}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
    >
      <span className="lab2-tool-icon" aria-hidden>{symbol ? <Icon name={symbol} /> : icon}</span>
      <span className="lab2-tool-label">{label}</span>
    </button>
  );
}
