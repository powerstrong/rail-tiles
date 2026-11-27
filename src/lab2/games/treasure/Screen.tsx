import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { play } from '../../../ui/sound';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { TreasureStage } from './index';
import { type Hint, type PlayState, crabsLeft, dig, fresh, hint, neighbours, numbers, started, starsFor, toggleFlag, won } from './model';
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

const Chest = () => (
  <svg className="treasure-chest" viewBox="0 0 120 100" aria-hidden>
    <g className="treasure-chest-glow">
      <circle cx="60" cy="40" r="34" fill="#ffe27a" opacity="0.55" />
    </g>
    <path d="M18 50 L102 50 L98 92 L22 92 Z" fill="#a8622a" stroke="#6e3d16" strokeWidth="3" />
    <rect x="18" y="62" width="84" height="8" fill="#f2c443" />
    <g className="treasure-chest-lid">
      <path d="M16 50 Q16 22 60 22 Q104 22 104 50 Z" fill="#c17732" stroke="#6e3d16" strokeWidth="3" />
      <path d="M54 22 L66 22 L66 50 L54 50 Z" fill="#f2c443" />
    </g>
    <circle cx="44" cy="46" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
    <circle cx="60" cy="42" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
    <circle cx="76" cy="46" r="7" fill="#ffd94a" stroke="#c99a10" strokeWidth="2" />
    <path d="M56 70 L64 70 L64 80 L56 80 Z" fill="#6e3d16" />
    <path d="M90 30 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1 Z" fill="#fff6a8" className="treasure-spark" />
    <path d="M24 26 l2 4 4 1 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -1 Z" fill="#fff6a8" className="treasure-spark s2" />
  </svg>
);

const MSG: Record<Hint['kind'], string> = {
  start: '❌ 표시부터 파 봐요!',
  wrongFlag: '이 깃발은 틀렸어요. 눌러서 빼요',
  safe: '반짝이는 칸은 안전해요. 파 봐요!',
  crab: '반짝이는 칸엔 꽃게가 있어요! 🚩',
};

export default function TreasureScreen({ stage, onCleared }: LabScreenProps<TreasureStage>) {
  const nums = useMemo(() => numbers(stage), [stage]);
  const [history, setHistory] = useState<PlayState[]>(() => [fresh(stage)]);
  const [mode, setMode] = useState<Mode>('dig');
  const [slips, setSlips] = useState(0);
  const [msg, setMsg] = useState('');
  const [glow, setGlow] = useState<{ cell: number; because: number[] } | null>(null);
  const [focus, setFocus] = useState(-1);
  const [wave, setWave] = useState<{ id: number; order: Map<number, number> }>({ id: 0, order: new Map() });
  const [shake, setShake] = useState(-1);
  const s = history[history.length - 1];
  const done = won(stage, s);
  const reported = useRef(false);
  useEffect(() => {
    if (done && !reported.current) {
      reported.current = true;
      onCleared(starsFor(slips));
    }
  }, [done]);
  useEffect(() => {
    if (focus < 0) return;
    const t = setTimeout(() => setFocus(-1), 1400);
    return () => clearTimeout(t);
  }, [focus]);

  const push = (next: PlayState) => setHistory((h) => [...h, next]);

  const press = (i: number) => {
    if (done) return;
    setFocus(-1);
    if (!started(s)) {
      if (i !== stage.start || mode === 'flag') {
        play('deny');
        setMsg(MSG.start);
        setGlow({ cell: stage.start, because: [] });
        return;
      }
    }
    if (s.dug[i]) {
      if (nums[i] > 0) setFocus(i);
      return;
    }
    if (s.pinched[i]) return;
    if (mode === 'flag') {
      play(s.flags[i] ? 'erase' : 'pickup');
      setGlow(null);
      setMsg('');
      push(toggleFlag(s, i));
      return;
    }
    if (s.flags[i]) {
      play('deny');
      setMsg('깃발 칸은 못 파요. 🚩 깃발로 빼요');
      return;
    }
    const r = dig(stage, s, i, nums);
    setGlow(null);
    if (r.result === 'crab') {
      play('bump');
      setSlips((x) => x + 1);
      setShake(i);
      setMsg('앗, 꽃게한테 물렸어요! 🦀');
    } else {
      play(r.result === 'area' ? 'swish' : 'place');
      setMsg('');
    }
    setWave((w) => ({ id: w.id + 1, order: new Map(r.opened.map((c, k) => [c, k])) }));
    push(r.state);
  };

  const onHint = () => {
    const h = hint(stage, s);
    if (!h) return;
    play('pop');
    if (h.kind !== 'start') setSlips((x) => x + 1);
    setFocus(-1);
    setGlow({ cell: h.cell, because: 'because' in h ? h.because : [] });
    setMsg(MSG[h.kind]);
    if (h.kind === 'crab' && mode !== 'flag') setMode('flag');
    if ((h.kind === 'safe' || h.kind === 'start') && mode !== 'dig') setMode('dig');
    if (h.kind === 'wrongFlag' && mode !== 'flag') setMode('flag');
  };

  const left = crabsLeft(stage, s);
  const focusRing = new Set(focus >= 0 ? neighbours(stage.w, stage.h, focus) : []);
  const because = new Set(glow?.because ?? []);
  const line = done ? '보물을 찾았어요! 🎉' : msg || (started(s) ? (mode === 'flag' ? '꽃게 자리를 눌러요' : stage.tip ?? '안전한 모래를 파요') : MSG.start);

  return (
    <LabLayout
      aspect={stage.w / stage.h}
      status={
        <span className="treasure-status">
          <span className="treasure-chip" aria-label={`남은 꽃게 ${left}마리`}>🦀 {left}</span>
          {mode === 'flag' && !done && <span className="treasure-chip flag">🚩 깃발 꽂는 중</span>}
          {slips > 0 && <span className="treasure-chip soft" aria-label={`실수와 힌트 ${slips}번`}>💦 {slips}</span>}
          <span className="treasure-line">{line}</span>
        </span>
      }
      board={
        <div className={`treasure-wrap${done ? ' won' : ''}${mode === 'flag' ? ' flagging' : ''}`}>
          <div className="treasure-grid" style={{ '--w': stage.w, '--h': stage.h } as CSSProperties} role="group" aria-label="보물섬 모래밭">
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
                glow?.cell === i ? 'glow' : '',
                because.has(i) ? 'because' : '',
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
                  onClick={() => press(i)}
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
              <Chest />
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
              setGlow(null);
              setMsg('');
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
              setGlow(null);
              setMsg('');
              setMode('dig');
            }}
          />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={onHint} />
        </>
      }
    />
  );
}
