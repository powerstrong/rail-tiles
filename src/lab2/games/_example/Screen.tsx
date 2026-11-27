import { type CSSProperties, useEffect, useState } from 'react';
import { play } from '../../../ui/sound';
import './example.css';
import { LabLayout, LabTool } from '../../kit';
import type { LabScreenProps } from '../../types';
import type { ExampleStage } from './index';
import { hint, solved, start, starsFor, tap } from './model';

export default function ExampleScreen({ stage, onCleared }: LabScreenProps<ExampleStage>) {
  const [history, setHistory] = useState(() => [start(stage.size)]);
  const [glow, setGlow] = useState(-1);
  const s = history[history.length - 1];
  const done = solved(s);
  useEffect(() => {
    if (done) onCleared(starsFor(s));
  }, [done]);
  const press = (i: number) => {
    if (done) return;
    play('place');
    setGlow(-1);
    setHistory((h) => [...h, tap(h[h.length - 1], i)]);
  };
  const left = s.lit.filter((x) => !x).length;
  return (
    <LabLayout
      aspect={1}
      status={done ? '다 켰어요!' : `남은 칸 ${left} · 누른 횟수 ${s.taps}`}
      board={
        <div className="lab2x-grid" style={{ '--n': stage.size } as CSSProperties} role="group" aria-label="불 켜기 판">
          {s.lit.map((on, i) => (
            <button key={i} className={`lab2x-tile${on ? ' on' : ''}${glow === i ? ' glow' : ''}`} aria-label={`${Math.floor(i / stage.size) + 1}줄 ${(i % stage.size) + 1}번째 칸${on ? ', 켜짐' : ''}`} aria-pressed={on} onClick={() => press(i)} />
          ))}
        </div>
      }
      controls={
        <>
          <LabTool icon="↶" label="되돌리기" disabled={history.length < 2 || done} onClick={() => setHistory((h) => h.slice(0, -1))} />
          <LabTool icon="⟲" label="처음부터" disabled={history.length < 2 || done} onClick={() => setHistory([start(stage.size)])} />
          <LabTool icon="💡" label="힌트" disabled={done} onClick={() => setGlow(hint(s))} />
        </>
      }
    />
  );
}
