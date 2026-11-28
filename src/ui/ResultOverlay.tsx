import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';

const SHOW_MS = 820;

/** Give the board ceremony one beat and shield its final input from the result buttons. */
export function ResultOverlay({ label, children }: { label: string; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const frame = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(frame);
    }
    const t = window.setTimeout(() => setReady(true), SHOW_MS);
    return () => clearTimeout(t);
  }, []);
  useLayoutEffect(() => {
    if (ready) content.current?.querySelector<HTMLButtonElement>('.result-actions button')?.focus({ preventScroll: true });
  }, [ready]);
  return (
    <div className={ready ? 'overlay result-overlay' : 'overlay result-overlay arming'} role="dialog" aria-label={label}>
      <div ref={content} {...(ready ? {} : { inert: '' })} style={{ display: 'contents' }}>
        {children}
      </div>
    </div>
  );
}
