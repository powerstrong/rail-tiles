import { useEffect, useRef } from 'react';

/**
 * The phone's back button (and the browser's) steps back one screen instead of closing the app.
 *
 * While any screen has somewhere to go back to, one extra history entry sits on top of the page.
 * Pressing back pops it; the deepest registered handler runs and the entry is put back.
 * On the title screen nothing is registered, the entry is removed, and back leaves the app as usual.
 */

type Entry = { level: number; seq: number; run: () => void };

const entries = new Set<Entry>();
let seq = 0;
let armed = false;
let ignoreNextPop = false;
let scheduled = false;
let listening = false;

const GUARD = { railTilesBack: true };

function top(): Entry | undefined {
  let best: Entry | undefined;
  for (const e of entries) if (!best || e.level > best.level || (e.level === best.level && e.seq > best.seq)) best = e;
  return best;
}

/** Add or remove the extra history entry to match whether anything can go back. Runs after a screen change settles. */
function sync() {
  scheduled = false;
  if (entries.size > 0 && !armed) {
    history.pushState(GUARD, '');
    armed = true;
  } else if (entries.size === 0 && armed && history.state?.railTilesBack) {
    armed = false;
    ignoreNextPop = true;
    history.back();
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(sync, 0);
}

function onPop() {
  if (ignoreNextPop) {
    ignoreNextPop = false;
    return;
  }
  armed = false;
  top()?.run();
  schedule();
}

function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('popstate', onPop);
  // A reload keeps the extra entry from before; reuse it instead of stacking another.
  if (history.state?.railTilesBack) armed = true;
}

/**
 * While mounted with a handler, the back button runs it. A deeper `level` wins over a shallower one
 * (a game inside the lab over the app's own screens); `null` registers nothing.
 */
export function useBackButton(handler: (() => void) | null, level = 0) {
  const latest = useRef(handler);
  latest.current = handler;
  const active = handler !== null;
  useEffect(() => {
    if (!active) return;
    listen();
    const entry: Entry = { level, seq: ++seq, run: () => latest.current?.() };
    entries.add(entry);
    schedule();
    return () => {
      entries.delete(entry);
      schedule();
    };
  }, [active, level]);
}
