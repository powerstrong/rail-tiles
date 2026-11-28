import { createContext, type ReactNode, useContext, useEffect, useRef } from 'react';
import { StarRow } from './StageSelect';
import { ArtImage } from './art/ArtImage';
import { Icon } from './primitives/Icon';
import { FIT_QUERY } from './BoardFirst';

/** World id when a chapter or the entire world has just been completed. */
export const StageRewardContext = createContext<string | undefined>(undefined);

export function CompletionStamp({ world }: { world?: string }) {
  return <span className={`completion-art${world ? ' has-keepsake' : ''}`} aria-hidden="true">
    {world && <ArtImage id={`worlds/${world}/host`} format="host" className="completion-host" sizes="50px" />}
    <ArtImage id={world ? `worlds/${world}/gift` : 'shared/clear-vignette'} format={world ? 'gift' : 'vignette'}
      className="completion-stamp" sizes="86px" fallback={<Icon name="check" />} />
  </span>;
}

/** Shared success content; recording, sound and board celebrations stay with each game. */
export function StageCompletion({ stars, hasNext, onNext, onBack, className, nextClassName,
  backClassName, actionsClassName, children, note, overlay = false, scroll = true }: {
  stars: number; hasNext: boolean; onNext: () => void; onBack: () => void;
  className: string; nextClassName?: string; backClassName?: string; actionsClassName?: string;
  children?: ReactNode; note?: string; overlay?: boolean; scroll?: boolean;
}) {
  const world = useContext(StageRewardContext);
  const card = useRef<HTMLElement>(null);
  // Only world unlocks and the daily refresh schedule reach this prop. Keep them brief.
  const notice = note?.startsWith('🚂') ? '새 여행지가 열렸어요.' : note?.replace(/^🔥 .* · /, '');
  useEffect(() => {
    // ResultOverlay moves focus after its existing board ceremony has finished.
    if (overlay) return;
    const button = card.current?.querySelector<HTMLButtonElement>('button');
    button?.focus({ preventScroll: true });
    // Reveal the whole card so its stars and the focused button's outline stay visible.
    // A fitted phone play screen (`.play-fit`) makes room for the card itself: no scroll there.
    const fitted = !!card.current?.closest('.play-fit') && window.matchMedia(FIT_QUERY).matches;
    if (scroll && !fitted) card.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [overlay, scroll]);
  return <section ref={card} className={`${className} stage-clear${overlay ? '' : ' play-keep'}`} aria-label="스테이지 완료">
    <div className="completion-score">
      <CompletionStamp world={world} />
      <StarRow count={stars} className="result-stars" />
    </div>
    {children}
    {notice && <p className="clear-note">{notice}</p>}
    <div className={actionsClassName}>
      {hasNext && <button className={nextClassName} onClick={onNext}>다음 스테이지 →</button>}
      <button className={backClassName} onClick={onBack}>스테이지 고르기</button>
    </div>
  </section>;
}
