import { type ReactNode, useLayoutEffect, useRef } from 'react';

const shortScreen = () => window.matchMedia('(max-height: 480px)').matches;
/** Phones and small tablets taller than the Flip cover: where `.play-fit` screens fit the board. */
export const FIT_QUERY = '(min-height: 481px) and (max-width: 1100px)';
const fitScreen = () => window.matchMedia(FIT_QUERY).matches;

/** Re-enter the play viewport after resetting a stage from its scrollable tools. */
export function showBoard() {
  const board = document.querySelector('.board-first');
  requestAnimationFrame(() => {
    if (shortScreen() && board?.isConnected) board.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
}

/** Normal screens flatten these wrappers; only short screens get a play viewport. */
export function BoardFirst({ children, status, sideControls = false }: { children: ReactNode; status?: ReactNode; sideControls?: boolean }) {
  const block = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (shortScreen()) block.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    const secondary = block.current?.querySelector<HTMLElement>(':scope > .board-first-secondary');
    const observer = new ResizeObserver(() => {
      if (secondary) block.current?.style.setProperty('--board-first-after', `${secondary.offsetHeight}px`);
    });
    if (secondary) observer.observe(secondary);
    // Entry and an explicit restart are the only scroll destinations. Folding
    // or resizing must not pull a reader away from the menu or help tools.
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);
  return <section className={`board-first${sideControls ? ' board-first-side' : ''}`} ref={block} aria-label="게임 화면">
    <div className="board-first-handle" aria-hidden="true">▲ 메뉴 · 아래로 밀어 보기</div>
    {children}
    {status != null && <div className="board-first-status" role="status">{status}</div>}
    <div className="board-first-handle board-first-more" aria-hidden="true">▼ 도움 도구 · 위로 밀어 보기</div>
  </section>;
}

/** Fit the entire drawing surface, including its frame, without a scroll gutter.
 * Controls are siblings of this map and retain their native 44px touch targets.
 * Scaling the actual DOM also preserves SVG hit testing and pointer coordinates.
 *
 * Short screens (Flip cover): the map is the flexible part of the 100dvh play viewport.
 * Taller phones and small tablets (FIT_QUERY), inside a `.play-fit` screen: the map gets
 * whatever height is left once everything from the top of the screen down to the last
 * `.play-keep` control is counted, so the board, the status line and the move controls all
 * share one screen (see docs/PHONE_LAYOUT.md). Controls placed beside the map (wide screens) are not counted.
 */
export function BoardMap({ children }: { children: ReactNode }) {
  const map = useRef<HTMLDivElement>(null), drawing = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const area = map.current!, art = drawing.current!;
    const screen = area.closest<HTMLElement>('.play-fit');
    let frame = 0;
    const place = (width: number, height: number, margin = { x: 4, y: 8 }) => {
      const naturalWidth = art.scrollWidth, naturalHeight = art.offsetHeight;
      if (!naturalWidth || !naturalHeight) return;
      const scale = Math.min(1, (width - margin.x) / naturalWidth, (height - margin.y) / naturalHeight);
      art.style.transform = `scale(${scale})`;
      art.style.left = `${(width - naturalWidth * scale) / 2}px`;
      art.style.top = `${(height - naturalHeight * scale) / 2}px`;
    };
    const fitTall = (main: HTMLElement) => {
      const width = area.clientWidth;
      if (!width) return;
      const mapBox = area.getBoundingClientRect(), mainBox = main.getBoundingClientRect();
      let bottom = mapBox.bottom;
      for (const keep of main.querySelectorAll<HTMLElement>('.play-keep')) {
        const box = keep.getBoundingClientRect();
        // Beside the map (a wide screen's side column): it has its own height.
        if (!box.height || box.left >= mapBox.right - 1 || box.right <= mapBox.left + 1) continue;
        // A sheet floating over the page (the small-phone lab clear card) takes no room.
        if (getComputedStyle(keep).position === 'fixed') continue;
        bottom = Math.max(bottom, box.bottom);
      }
      const pad = parseFloat(getComputedStyle(main).paddingBottom) || 0;
      // Space taken by everything but the map, from the top of the page.
      const other = bottom - mapBox.height - mainBox.top + main.offsetTop + pad;
      const naturalHeight = art.offsetHeight * (art.scrollWidth > width ? width / art.scrollWidth : 1);
      const room = Math.max(200, document.documentElement.clientHeight - Math.ceil(other) - 1);
      const height = Math.floor(Math.min(room, naturalHeight));
      if (area.style.height !== `${height}px`) area.style.height = `${height}px`;
      place(width, height, { x: 0, y: 0 });
    };
    // Never move the board under a finger that is drawing on it: refit once it lifts.
    let holding = false, stale = false;
    const fit = () => {
      cancelAnimationFrame(frame);
      if (holding) { stale = true; return; }
      if (shortScreen()) {
        area.style.removeProperty('height');
        const width = area.clientWidth, height = area.clientHeight;
        if (width && height) place(width, height);
        return;
      }
      if (screen && fitScreen()) { fitTall(screen); return; }
      art.removeAttribute('style');
      area.style.removeProperty('height');
    };
    const later = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fit); };
    const observer = new ResizeObserver(later);
    observer.observe(area); observer.observe(art);
    if (screen) {
      observer.observe(screen);
      for (const keep of screen.querySelectorAll('.play-keep')) observer.observe(keep);
    }
    // DOM changes (a status line, a note, the clear card) refit on the next frame.
    const mutation = new MutationObserver(later);
    mutation.observe(screen ?? art, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', fit);
    const press = () => { if (screen && fitScreen()) holding = true; };
    const lift = () => {
      if (!holding) return;
      holding = false;
      if (stale) { stale = false; later(); }
    };
    art.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', lift, true);
    window.addEventListener('pointercancel', lift, true);
    fit();
    // The first pass can see the previous screen's scrollbar (a long stage list); a second pass
    // measures the settled page, so the board is right before the first paint.
    fit();
    return () => {
      cancelAnimationFrame(frame); observer.disconnect(); mutation.disconnect(); window.removeEventListener('resize', fit);
      art.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', lift, true);
      window.removeEventListener('pointercancel', lift, true);
    };
  }, []);
  return <div className="board-first-map" ref={map}><div className="board-first-fit" ref={drawing}>{children}</div></div>;
}
