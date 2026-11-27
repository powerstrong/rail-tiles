import { type CSSProperties, type PointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { TreasureStage } from './index';
import { type Hint, type PlayState, chord, cleared, crabsLeft, dig, fresh, hint, needsPair, neighbours, numbers, started, starsFor, toggleFlag, warnedBy, won } from './model';
import './treasure.css';

type Mode = 'dig' | 'flag';

const Crab = () => (
  <svg className="treasure-crab" viewBox="0 0 40 40" aria-hidden>
    <g stroke="#b8321f" strokeWidth="2.2" strokeLinecap="round" fill="none">
      <path d="M9 27 L4 31 M10 30 L6 35 M31 27 L36 31 M30 30 L34 35" />
      <path d="M15 17 L14 11 M25 17 L26 11" />
      <path d="M11 22 Q6 22 6 17 M29 22 Q34 22 34 17" />
    </g>
    <path d="M2 14 Q6 7 10 13 L7 14 Z M38 14 Q34 7 30 13 L33 14 Z" fill="#ef5a3c" stroke="#b8321f" strokeWidth="1.2" />
    <ellipse cx="20" cy="25" rx="12.5" ry="8.5" fill="#ef5a3c" stroke="#b8321f" strokeWidth="1.5" />
    <circle cx="14" cy="10" r="3.2" fill="#fff" stroke="#b8321f" strokeWidth="1" />
    <circle cx="26" cy="10" r="3.2" fill="#fff" stroke="#b8321f" strokeWidth="1" />
    <circle cx="14.6" cy="10.4" r="1.5" fill="#222" />
    <circle cx="26.6" cy="10.4" r="1.5" fill="#222" />
    <ellipse cx="13.5" cy="26" rx="2.2" ry="1.4" fill="#ff9c8a" />
    <ellipse cx="26.5" cy="26" rx="2.2" ry="1.4" fill="#ff9c8a" />
    <path d="M17 26 Q20 29 23 26" stroke="#7a1d10" strokeWidth="1.5" fill="none" strokeLinecap="round" />
  </svg>
);

const Flag = () => (
  <svg className="treasure-flag" viewBox="0 0 40 40" aria-hidden>
    <ellipse cx="17" cy="34" rx="9" ry="3" fill="#c9a35d" />
    <path d="M15 34 L15 6" stroke="#6b4a2b" strokeWidth="3" strokeLinecap="round" />
    <path d="M16 7 L33 13 L16 20 Z" fill="#e8473b" stroke="#a82a20" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

const XMark = () => (
  <svg className="treasure-x" viewBox="0 0 40 40" aria-hidden>
    <path d="M10 10 L30 30 M30 10 L10 30" stroke="#d63b2b" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

const Shell = () => (
  <svg className="treasure-shell" viewBox="0 0 40 40" aria-hidden>
    <path d="M20 8 Q33 12 32 28 L8 28 Q7 12 20 8 Z" fill="#ffd3c4" stroke="#e59a82" strokeWidth="1.5" />
    <path d="M20 9 L20 28 M14 11 L12 28 M26 11 L28 28" stroke="#e59a82" strokeWidth="1.3" />
  </svg>
);

const COINS = [
  { x: -46, y: -70, d: 0 },
  { x: 40, y: -84, d: 60 },
  { x: -18, y: -96, d: 120 },
  { x: 58, y: -50, d: 180 },
  { x: -60, y: -40, d: 240 },
  { x: 12, y: -74, d: 300 },
];

/** The treasure chest: rises, the lid flips open and coins (and the stage's special find) burst out. */
const Chest = ({ find }: { find?: TreasureStage['find'] }) => (
  <div className="treasure-chest-box">
    <svg className="treasure-chest" viewBox="0 0 120 110" aria-hidden>
      <g className="treasure-chest-glow">
        <circle cx="60" cy="52" r="36" fill="#ffe27a" opacity="0.55" />
      </g>
      <path d="M22 56 L98 56 L95 66 L25 66 Z" fill="#3b2410" />
      <circle cx="44" cy="58" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
      <circle cx="60" cy="55" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
      <circle cx="76" cy="58" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
      <path d="M18 60 L102 60 L98 102 L22 102 Z" fill="#a8622a" stroke="#6e3d16" strokeWidth="3" />
      <rect x="18" y="72" width="84" height="8" fill="#f2c443" />
      <path d="M56 80 L64 80 L64 90 L56 90 Z" fill="#6e3d16" />
      <g className="treasure-chest-lid">
        <path d="M16 60 Q16 32 60 32 Q104 32 104 60 Z" fill="#c17732" stroke="#6e3d16" strokeWidth="3" />
        <path d="M54 32 L66 32 L66 60 L54 60 Z" fill="#f2c443" />
      </g>
      <path d="M92 26 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1 Z" fill="#fff6a8" className="treasure-spark" />
      <path d="M22 30 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1 Z" fill="#fff6a8" className="treasure-spark s2" />
    </svg>
    {COINS.map((c, k) => (
      <span key={k} className="treasure-coin" style={{ '--x': `${c.x}%`, '--y': `${c.y}%`, '--d': `${1000 + c.d}ms` } as CSSProperties} />
    ))}
    {find && (
      <span className="treasure-find" aria-hidden>
        {find.emoji}
      </span>
    )}
  </div>
);

/** Chapter decorations around the board (palms on the palm island, bats in the cave). */
const DECOR: Record<number, string[]> = { 1: ['🐚', '⭐'], 2: ['🌴', '🥥'], 3: ['🦇', '🦇'] };

const chapterOf = (id: string) => {
  const n = Number(id.slice(1));
  return n <= 5 ? 1 : n <= 10 ? 2 : 3;
};

interface Glow {
  /** Square to dig / flag (-1: none). */
  cell: number;
  /** Number squares the reason is about (dashed). */
  because: number[];
  /** Two-number rule: the shared squares (circled). */
  zone: number[];
  /** Two-beat explanation: 1 = showing the zone, 2 = showing the answer. */
  phase: 1 | 2;
}

const LONG_PRESS_MS = 420;

export default function TreasureScreen({ stage, onCleared }: LabScreenProps<TreasureStage>) {
  const nums = useMemo(() => numbers(stage), [stage]);
  const ch = chapterOf(stage.id);
  const [history, setHistory] = useState<PlayState[]>(() => [fresh(stage)]);
  const [mode, setMode] = useState<Mode>('dig');
  const [slips, setSlips] = useState(0);
  const [msg, setMsg] = useState('');
  const [glow, setGlow] = useState<Glow | null>(null);
  const [focus, setFocus] = useState(-1);
  const [wave, setWave] = useState<{ id: number; order: Map<number, number> }>({ id: 0, order: new Map() });
  const [shake, setShake] = useState(-1);
  const s = history[history.length - 1];
  const allDug = won(stage, s);
  const done = cleared(stage, s, stage.needFlags);
  const reported = useRef(false);
  const beat = useRef<ReturnType<typeof setTimeout>>();
  const lastHintState = useRef<PlayState | null>(null);
  const guided = useRef(false);
  const press$ = useRef<{ cell: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const longFired = useRef(-1);

  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      clearTimeout(beat.current);
      setGlow(null);
      onCleared(starsFor(slips, stage.w * stage.h));
    }
  }, [done]);
  useEffect(() => {
    if (focus < 0) return;
    const t = setTimeout(() => setFocus(-1), 1600);
    return () => clearTimeout(t);
  }, [focus]);
  useEffect(() => () => clearTimeout(beat.current), []);
  // Flag stage: once every safe square is dug, only flags are left to place.
  useEffect(() => {
    if (allDug && !done && mode !== 'flag') setMode('flag');
  }, [allDug, done]);
  // Guided stages: the first time two numbers are needed together, show how (free).
  useEffect(() => {
    if (!stage.guide || guided.current || done) return;
    if (!needsPair(stage, s)) return;
    const h = hint(stage, s, stage.needFlags);
    if (!h || !('rule' in h) || h.rule !== 'pair') return;
    const t = setTimeout(() => {
      guided.current = true;
      showHint({ ...h, say: [`새 방법! ${h.say[0]}`, h.say[1]] });
    }, 500);
    return () => clearTimeout(t);
  }, [s]);

  const push = (next: PlayState) => setHistory((h) => [...h, next]);
  const quiet = () => {
    clearTimeout(beat.current);
    setGlow(null);
    setMsg('');
  };

  const showHint = (h: Hint) => {
    clearTimeout(beat.current);
    setFocus(-1);
    const because = 'because' in h ? h.because : [];
    const zone = 'zone' in h && h.zone ? h.zone : [];
    const two = h.say.length > 1;
    setGlow({ cell: h.cell, because, zone, phase: two ? 1 : 2 });
    setMsg(h.say[0]);
    if (two)
      beat.current = setTimeout(() => {
        setGlow((g) => (g ? { ...g, phase: 2 } : g));
        setMsg(h.say[1]);
      }, 2200);
    if (h.kind === 'crab' || h.kind === 'wrongFlag') setMode('flag');
    else setMode('dig');
  };

  const pinch = (cell: number, before: PlayState) => {
    play('bump');
    setSlips((x) => x + 1);
    setShake(cell);
    const warned = warnedBy(stage, before, cell);
    clearTimeout(beat.current);
    if (warned.length) {
      setGlow({ cell: -1, because: warned, zone: [], phase: 2 });
      setMsg('앗, 물렸어요! 점선 숫자가 알려 줬어요 🦀');
    } else {
      setGlow(null);
      setMsg('앗, 꽃게한테 물렸어요! 🦀');
    }
  };

  const flagAt = (i: number) => {
    if (!started(s) || s.dug[i] || s.pinched[i]) return false;
    play(s.flags[i] ? 'erase' : 'pickup');
    quiet();
    push(toggleFlag(s, i));
    return true;
  };

  const press = (i: number) => {
    if (done) return;
    setFocus(-1);
    if (!started(s)) {
      if (i !== stage.start) {
        play('deny');
        setMsg('❌ 표시부터 파 봐요!');
        setGlow({ cell: stage.start, because: [], zone: [], phase: 2 });
        return;
      }
      // The X always digs, even if the flag tool was switched on first.
      if (mode === 'flag') setMode('dig');
    } else if (s.dug[i]) {
      if (nums[i] <= 0) return;
      const r = chord(stage, s, i, nums);
      if (r) {
        play('swish');
        setWave((w) => ({ id: w.id + 1, order: new Map(r.opened.map((c, k) => [c, k])) }));
        push(r.state);
        if (r.crab >= 0) pinch(r.crab, s);
        else quiet();
        return;
      }
      const ns = neighbours(stage.w, stage.h, i);
      const marked = ns.filter((n) => s.flags[n] || s.pinched[n]).length;
      clearTimeout(beat.current);
      setGlow(null);
      setFocus(i);
      setMsg(marked ? `둘레 꽃게 ${nums[i]}마리 중 🚩 ${marked}개` : `둘레 8칸에 꽃게 ${nums[i]}마리`);
      return;
    } else if (s.pinched[i]) return;
    else if (mode === 'flag') {
      flagAt(i);
      return;
    } else if (s.flags[i]) {
      play('deny');
      setMsg('깃발 칸은 못 파요. 꾹 누르면 빠져요');
      return;
    }
    const r = dig(stage, s, i, nums);
    if (r.result === 'crab') pinch(i, s);
    else {
      play(r.result === 'area' ? 'swish' : 'place');
      quiet();
    }
    setWave((w) => ({ id: w.id + 1, order: new Map(r.opened.map((c, k) => [c, k])) }));
    push(r.state);
  };

  const onHint = () => {
    const h = hint(stage, s, stage.needFlags);
    if (!h) return;
    play('pop');
    // Free: the X pointer, practice chapter, and asking again without moving.
    if (h.kind !== 'start' && !stage.freeHints && lastHintState.current !== s) setSlips((x) => x + 1);
    lastHintState.current = s;
    showHint(h);
  };

  // Long press on buried sand plants / lifts a flag without the flag tool.
  const down = (i: number, e: PointerEvent) => {
    if (done || s.dug[i] || s.pinched[i] || !started(s)) return;
    clearTimeout(press$.current?.timer);
    const timer = setTimeout(() => {
      press$.current = null;
      if (flagAt(i)) {
        longFired.current = i;
        navigator.vibrate?.(25);
      }
    }, LONG_PRESS_MS);
    press$.current = { cell: i, x: e.clientX, y: e.clientY, timer };
  };
  const cancel = () => {
    if (press$.current) clearTimeout(press$.current.timer);
    press$.current = null;
  };
  const move = (e: PointerEvent) => {
    const p = press$.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) cancel();
  };
  const click = (i: number) => {
    cancel();
    if (longFired.current === i) {
      longFired.current = -1;
      return;
    }
    longFired.current = -1;
    press(i);
  };

  const left = done ? 0 : crabsLeft(stage, s);
  const focusRing = new Set(focus >= 0 ? neighbours(stage.w, stage.h, focus) : []);
  const because = new Set(glow?.because ?? []);
  const zone = new Set(glow?.zone ?? []);
  const idle = allDug && stage.needFlags ? '이제 꽃게 자리에 🚩를 다 꽂아요!' : mode === 'flag' ? '꽃게 자리를 눌러 🚩' : stage.tip ?? '안전한 모래를 파요';
  const line = done ? (stage.find ? `${stage.find.name}까지 찾았어요! 🎉` : '보물을 찾았어요! 🎉') : msg || (started(s) ? idle : '❌ 표시부터 파 봐요!');

  return (
    <LabLayout
      aspect={stage.w / stage.h}
      status={
        <span className="treasure-status">
          <span className="treasure-chips">
            <span className="treasure-chip" aria-label={`남은 꽃게 ${left}마리`}>🦀 {left}</span>
            {mode === 'flag' && !done && <span className="treasure-chip flag">🚩 깃발 꽂는 중</span>}
            {slips > 0 && <span className="treasure-chip soft" aria-label={`실수와 힌트 ${slips}번`}>💦 {slips}</span>}
          </span>
          <span className="treasure-line">{line}</span>
        </span>
      }
      board={
        <div className={`treasure-wrap ch${ch}${done ? ' won' : ''}${mode === 'flag' ? ' flagging' : ''}`}>
          <span className="treasure-decor a" aria-hidden>{DECOR[ch][0]}</span>
          <span className="treasure-decor b" aria-hidden>{DECOR[ch][1]}</span>
          <div
            className="treasure-grid"
            style={{ '--w': stage.w, '--h': stage.h } as CSSProperties}
            role="group"
            aria-label="보물섬 모래밭"
            onPointerMove={move}
            onPointerUp={cancel}
            onPointerCancel={cancel}
            onPointerLeave={cancel}
            onContextMenu={(e) => e.preventDefault()}
          >
            {s.dug.map((isDug, i) => {
              const crab = nums[i] < 0;
              const order = wave.order.get(i);
              const showCrab = s.pinched[i] || (done && crab);
              let label = `${Math.floor(i / stage.w) + 1}줄 ${(i % stage.w) + 1}칸, `;
              label += isDug ? (nums[i] ? `숫자 ${nums[i]}` : '빈 칸') : s.pinched[i] ? '꽃게' : s.flags[i] ? '깃발' : !started(s) && i === stage.start ? '엑스 표시 모래' : '모래';
              const cls = [
                'treasure-cell',
                isDug ? `dug n${nums[i]}` : 'sand',
                s.pinched[i] ? 'pinched' : '',
                showCrab ? 'crab' : '',
                glow?.cell === i && glow.phase === 2 ? 'glow' : '',
                because.has(i) ? 'because' : '',
                zone.size && glow?.because[0] === i ? 'pa' : '',
                zone.has(i) ? 'zone' : '',
                focus === i ? 'focus' : '',
                focusRing.has(i) ? 'ring' : '',
                shake === i ? 'shake' : '',
                order !== undefined ? 'pop' : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={order !== undefined ? `${i}:${wave.id}` : i}
                  className={cls}
                  style={order !== undefined ? ({ '--d': `${Math.min(order, 30) * 22}ms` } as CSSProperties) : done && crab ? ({ '--d': `${(i % 5) * 90}ms` } as CSSProperties) : undefined}
                  aria-label={label}
                  onPointerDown={(e) => down(i, e)}
                  onClick={() => click(i)}
                  onAnimationEnd={() => shake === i && setShake(-1)}
                >
                  {isDug && nums[i] > 0 && <b>{nums[i]}</b>}
                  {isDug && nums[i] === 0 && (i * 37) % 11 === 3 && <Shell />}
                  {!isDug && !showCrab && s.flags[i] && <Flag />}
                  {!isDug && !started(s) && i === stage.start && <XMark />}
                  {showCrab && <Crab />}
                </button>
              );
            })}
          </div>
          {done && (
            <div className="treasure-prize" aria-hidden>
              <Chest find={stage.find} />
            </div>
          )}
        </div>
      }
      controls={
        <>
          <LabTool
            icon="🚩"
            label="깃발"
            pressed={mode === 'flag'}
            disabled={done}
            onClick={() => {
              play('rotate');
              setMode((m) => (m === 'dig' ? 'flag' : 'dig'));
            }}
          />
          <LabTool
            icon="↶"
            label="되돌리기"
            disabled={history.length < 2 || done}
            onClick={() => {
              play('slide');
              quiet();
              setHistory((h) => h.slice(0, -1));
            }}
          />
          <LabTool
            icon="⟲"
            label="처음부터"
            disabled={history.length < 2 || done}
            onClick={() => {
              play('erase');
              setHistory([fresh(stage)]);
              setSlips(0);
              quiet();
              setMode('dig');
              guided.current = false;
            }}
          />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={onHint} />
        </>
      }
    />
  );
}
