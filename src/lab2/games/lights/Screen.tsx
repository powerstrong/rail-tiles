import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { LightsStage } from './index';
import { hint, litCount, reach, solved, start, starsFor, tap } from './model';
import './lights.css';

/** One cute paper lantern: awake and glowing when on, sleeping when off. */
function Lantern({ on }: { on: boolean }) {
  return (
    <svg className="lights-lantern" viewBox="0 0 40 44" aria-hidden>
      <line x1="20" y1="1" x2="20" y2="6" className="lights-string" />
      <rect x="13" y="5" width="14" height="4" rx="2" className="lights-cap" />
      <ellipse cx="20" cy="22" rx="14" ry="13" className="lights-body" />
      <path d="M11 16 Q20 13 29 16 M10 22 Q20 20 30 22 M11 28 Q20 30 29 28" className="lights-rib" />
      <rect x="14" y="34" width="12" height="4" rx="2" className="lights-cap" />
      <line x1="20" y1="38" x2="20" y2="43" className="lights-string" />
      {on ? (
        <g className="lights-face">
          <circle cx="15.5" cy="21" r="1.8" />
          <circle cx="24.5" cy="21" r="1.8" />
          <path d="M17 25.5 Q20 28 23 25.5" />
          <circle cx="12.5" cy="25" r="1.6" className="lights-blush" />
          <circle cx="27.5" cy="25" r="1.6" className="lights-blush" />
        </g>
      ) : (
        <g className="lights-face">
          <path d="M13.5 21 Q15.5 23 17.5 21 M22.5 21 Q24.5 23 26.5 21" />
          <path d="M18.5 26 Q20 27 21.5 26" />
        </g>
      )}
    </svg>
  );
}

const FIREFLIES = Array.from({ length: 12 }, (_, k) => k);

export default function LightsScreen({ stage, onCleared }: LabScreenProps<LightsStage>) {
  const [history, setHistory] = useState(() => [start(stage.rows)]);
  const [glow, setGlow] = useState(-1);
  /** Per lantern: the move that last flipped it, so its flip animation restarts. */
  const [stamp, setStamp] = useState<number[]>(() => Array(stage.rows.length * stage.rows[0].length).fill(0));
  const s = history[history.length - 1];
  const { w, h } = s.board;
  const done = solved(s);
  const reported = useRef(false);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    play('thanks');
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => onCleared(starsFor(s.taps, stage.par)), calm ? 350 : 1100);
    return () => window.clearTimeout(t);
  }, [done]);

  const press = (i: number) => {
    if (done || !s.board.cells[i]) return;
    play('pop');
    setGlow(-1);
    const move = s.taps + 1;
    setStamp((old) => {
      const next = old.slice();
      for (const j of reach(s.board, i)) next[j] = move * 1000 + j;
      return next;
    });
    setHistory((hs) => [...hs, tap(hs[hs.length - 1], i)]);
  };
  const undo = () => {
    play('erase');
    setGlow(-1);
    setHistory((hs) => hs.slice(0, -1));
  };
  const reset = () => {
    play('erase');
    setGlow(-1);
    setHistory((hs) => [hs[0]]);
  };
  const showHint = () => {
    const i = hint(s);
    if (i < 0) return;
    play('swish');
    setGlow(i);
  };

  const lit = litCount(s);
  const over = s.taps > stage.par;
  const status = done ? (
    '🌙 모두 잠들었어요!'
  ) : s.taps === 0 && stage.tip ? (
    <>💡 {stage.tip}</>
  ) : (
    <>
      <span className="lights-part">🏮 {lit}개 켜짐</span> · <span className="lights-part"><span className={over ? 'lights-over' : undefined}>{s.taps}번</span> / 목표 {stage.par}번</span>
    </>
  );

  return (
    <LabLayout
      aspect={w / (h * 1.1)}
      status={status}
      board={
        <div className={`lights-garden${done ? ' done' : ''}`} style={{ '--w': w, '--h': h } as CSSProperties}>
          <div className="lights-grid" role="group" aria-label="반딧불 정원">
            {s.board.cells.map((cell, i) =>
              cell ? (
                <button
                  key={i}
                  className={`lights-cell${s.on[i] ? ' on' : ''}${glow === i ? ' hint' : ''}`}
                  aria-label={`${Math.floor(i / w) + 1}줄 ${(i % w) + 1}번째 등불, ${s.on[i] ? '켜짐' : '꺼짐'}`}
                  aria-pressed={s.on[i]}
                  onClick={() => press(i)}
                >
                  <span key={stamp[i]} className={`lights-flip${stamp[i] ? ' go' : ''}`}>
                    <Lantern on={s.on[i]} />
                  </span>
                </button>
              ) : (
                <div key={i} className="lights-rock" aria-label="돌" role="img">
                  <svg viewBox="0 0 40 40" aria-hidden>
                    <path d="M6 30 Q5 18 15 13 Q24 8 32 16 Q37 22 34 30 Z" className="lights-stone" />
                    <path d="M10 19 Q16 12 24 13" className="lights-moss" />
                  </svg>
                </div>
              ),
            )}
          </div>
          {done && (
            <div className="lights-sky" aria-hidden>
              <span className="lights-moon">🌙</span>
              {FIREFLIES.map((k) => (
                <i key={k} style={{ '--k': k } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={undo} />
          <LabTool icon="⟲" label="처음부터" disabled={history.length < 2 || done} onClick={reset} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={showHint} />
        </>
      }
    />
  );
}
