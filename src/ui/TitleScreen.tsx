import { Icon } from './primitives/Icon';
import { Button } from './primitives/Button';
import { useEffect, useRef } from 'react';
import { ALL_DIRS, DX, DY, E, N, S, W } from '../engine/dir';
import { buildPath, poseAt, tileSegment } from '../engine/geometry';
import { C } from './art/palette';
import type { Decoration } from '../engine/stage';
import { DecorationArt, GroundDetail, TileBase, cellHash } from './art/SceneryArt';
import { CELL, SegmentArt } from './art/TrackArt';
import { CHIMNEY, TrainArt } from './art/TrainArt';
import { makePuff, useLook } from './look';
import { InstallButton } from './InstallButton';
import { poseTransform } from './trainRunner';
import { ThemeToggle } from './ThemeToggle';
import { VersionLabel } from './VersionLabel';

/** A closed 4×2 loop (columns 1–4, rows 0–1) the title train circles forever. */
const LOOP = buildPath([
  tileSegment(1.5, 0.5, S, E),
  tileSegment(2.5, 0.5, W, E),
  tileSegment(3.5, 0.5, W, E),
  tileSegment(4.5, 0.5, W, S),
  tileSegment(4.5, 1.5, N, W),
  tileSegment(3.5, 1.5, E, W),
  tileSegment(2.5, 1.5, E, W),
  tileSegment(1.5, 1.5, E, N),
]);

const COLS = 6;
const ROWS = 3;
const PAD = 22;

/** Scenery around the loop, same glyphs as stage maps. `.` is plain grass. */
const SCENERY = ['M . . . . T', 'T . . . . R', 'W W . T H T'];
const DECOS: Record<string, Decoration> = { T: 'tree', R: 'rock', M: 'mountain', W: 'water', H: 'house' };

/** The little loop of track with the player's train going round, puffing its chosen smoke. */
export function TitleLoop() {
  const trainRef = useRef<SVGGElement>(null);
  const smokeRef = useRef<SVGGElement>(null);
  const { smoke } = useLook();
  useEffect(() => {
    let frame = 0;
    let puffs = 0;
    let next = 0;
    const t0 = performance.now();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const tick = (now: number) => {
      const d = reduced ? 1.2 : (((now - t0) / 1000) * 1.1) % LOOP.length;
      const pose = poseAt(LOOP, d);
      trainRef.current?.setAttribute('transform', poseTransform(pose, CELL));
      if (!reduced && now >= next && smokeRef.current) {
        next = now + 380;
        const a = (pose.angle * Math.PI) / 180;
        smokeRef.current.appendChild(makePuff(smoke, pose.x * CELL + Math.cos(a) * CHIMNEY.x, pose.y * CELL + Math.sin(a) * CHIMNEY.x, puffs++));
      }
      if (!reduced) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [smoke]);

  const rows = SCENERY.map((r) => r.split(' '));
  const isWater = (x: number, y: number) => rows[y]?.[x] === 'W';
  const w = COLS * CELL;
  const h = ROWS * CELL;
  return (
    <svg className="title-loop" viewBox={`${-PAD} ${-PAD} ${w + PAD * 2} ${h + PAD * 2 + 8}`} aria-hidden>
      <rect x={-PAD + 3} y={-PAD + 9} width={w + PAD * 2} height={h + PAD * 2} rx={28} fill={C.shadow} />
      <rect x={-PAD} y={-PAD + 6} width={w + PAD * 2} height={h + PAD * 2} rx={28} fill={C.boardWoodDark} />
      <rect x={-PAD} y={-PAD} width={w + PAD * 2} height={h + PAD * 2} rx={28} fill={C.boardWoodHi} />
      <rect x={-PAD + 3} y={-PAD + 4} width={w + PAD * 2 - 6} height={h + PAD * 2 - 5} rx={25} fill={C.boardWood} />
      <rect x={-8} y={-8} width={w + 16} height={h + 16} rx={19} fill={C.boardWoodDark} />
      <rect x={-6} y={-4} width={w + 12} height={h + 10} rx={17} fill={C.boardInset} />
      {rows.flatMap((row, y) =>
        row.map((glyph, x) => (
          <g key={`${x},${y}`} transform={`translate(${x * CELL + 50} ${y * CELL + 50})`}>
            <TileBase variant="grass" alt={(x + y) % 2 === 1} />
            {glyph === '.' && y === 2 && <GroundDetail seed={cellHash(x, y, 7)} />}
          </g>
        )),
      )}
      {LOOP.segments.map((seg, i) => (
        <SegmentArt key={i} seg={seg} />
      ))}
      {rows.flatMap((row, y) =>
        row.map((glyph, x) =>
          DECOS[glyph] ? (
            <g key={`d${x},${y}`} transform={`translate(${x * CELL + 50} ${y * CELL + 50})`}>
              <DecorationArt
                deco={DECOS[glyph]}
                seed={cellHash(x, y, 3)}
                joins={glyph === 'W' ? ALL_DIRS.filter((d) => isWater(x + DX[d], y + DY[d])) : []}
              />
            </g>
          ) : null,
        ),
      )}
      <g ref={smokeRef} />
      <g ref={trainRef}>
        <TrainArt />
      </g>
    </svg>
  );
}

interface TitleProps {
  /** "강바람 철도 2-4": straight back into the game; null when there is nothing to continue. */
  continueText: string | null;
  /** Back into an unfinished stage (else on to the next one). */
  continueResume: boolean;
  onContinue: () => void;
  onPlay: () => void;
  onGarage: () => void;
  onSave: () => void;
  /** New train looks the player has not seen yet. */
  newLooks: number;
}

export function TitleScreen({ continueText, continueResume, onContinue, onPlay, onGarage, onSave, newLooks }: TitleProps) {
  return (
    <main className="title">
      <div className="title-settings"><ThemeToggle /></div>
      <VersionLabel />
      <div className="title-inner">
        <p className="title-kicker">내 기차로 떠나는 퍼즐 여행</p>
        <h1 className="logo">
          미지의<span>세계</span>
        </h1>
        <TitleLoop />
        <p className="title-copy">기차를 타고 낯선 퍼즐 세계를 하나씩 찾아가요.</p>
        {continueText ? (
          <>
            <Button className="big title-continue" onClick={onContinue} autoFocus>
              <span className="title-continue-main">▶ {continueResume ? '이어하기' : '다음 퍼즐'}</span>
              <span className="title-continue-sub">{continueText}</span>
            </Button>
            <Button variant="secondary" className="big-secondary" onClick={onPlay}>
              <Icon name="map" /> 노선도 보기
            </Button>
          </>
        ) : (
          <Button className="big" onClick={onPlay} autoFocus>
            시작하기
          </Button>
        )}
        <div className="title-more">
          <Button variant="secondary" onClick={onGarage}>
            <Icon name="paint" /> 기차 꾸미기
            {newLooks > 0 && <span className="new-dot">NEW {newLooks}</span>}
          </Button>
          <Button variant="secondary" onClick={onSave}>
            <Icon name="save" /> 기록 지키기
          </Button>
        </div>
        <InstallButton />
      </div>
    </main>
  );
}
