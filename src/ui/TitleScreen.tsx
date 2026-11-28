import { ArtImage } from './art/ArtImage';
import { Icon } from './primitives/Icon';
import { Button } from './primitives/Button';
import { useEffect, useRef } from 'react';
import { CHIMNEY, TrainArt } from './art/TrainArt';
import { makePuff, useLook } from './look';
import { InstallButton } from './InstallButton';
import { ThemeToggle } from './ThemeToggle';
import { VersionLabel } from './VersionLabel';

const TITLE_TRAIN_SCALE = 1.36;
const TITLE_TRACK_Y = 36;
const titlePose = (x: number) => `translate(${x} ${TITLE_TRACK_Y}) scale(${TITLE_TRAIN_SCALE})`;

/** The player's own train crosses the foreground of the station illustration. */
function TitleRide() {
  const train = useRef<SVGGElement>(null);
  const exhaust = useRef<SVGGElement>(null);
  const { smoke } = useLook();

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let lastPuff = -Infinity;
    let count = 0;
    const start = performance.now();
    const place = (x: number) => train.current?.setAttribute('transform', titlePose(x));
    const tick = (now: number) => {
      const x = 100 + ((now - start) / 11 + 40) % 800 - 120;
      place(x);
      if (x > 0 && x < 640 && now - lastPuff >= 400) {
        exhaust.current?.appendChild(makePuff(smoke, x + CHIMNEY.x * TITLE_TRAIN_SCALE, TITLE_TRACK_Y + CHIMNEY.y * TITLE_TRAIN_SCALE, count++));
        lastPuff = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (motion.matches) {
        exhaust.current?.replaceChildren();
        place(320);
      } else if (!document.hidden) {
        frame = requestAnimationFrame(tick);
      }
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [smoke]);

  return <svg className="title-rail" viewBox="0 0 640 70" aria-hidden="true">
    <path d="M0 36h640" stroke="#674a34" strokeWidth="42" strokeDasharray="7 15" opacity=".64" />
    <path d="M0 23h640M0 49h640" stroke="#454c50" strokeWidth="4" />
    <path d="M0 21h640M0 47h640" stroke="#e3d7c2" strokeWidth="1.5" opacity=".8" />
    <g ref={exhaust} />
    <g ref={train} transform={titlePose(320)}><TrainArt /></g>
  </svg>;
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
        <div className="title-scene">
          <ArtImage id="home/title" format="title" className="title-art" themed
            sizes="(max-width: 572px) calc(100vw - 32px), 540px" loading="eager" priority="high" />
          <TitleRide />
        </div>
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
