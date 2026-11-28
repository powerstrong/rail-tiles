import { CompletionStamp } from '../ui/StageCompletion';
import { ArtImage } from '../ui/art/ArtImage';
import { Icon } from '../ui/primitives/Icon';
import { IconButton } from '../ui/primitives/Button';
import { Component, type CSSProperties, type ReactNode, Suspense, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { useBackButton } from '../ui/backButton';
import { play } from '../ui/sound';
import { StarRow } from '../ui/StageSelect';
import { ThemeToggle } from '../ui/ThemeToggle';
import './lab2.css';
import { isHidden, isLabDev, loadLabGames } from './registry';
import { FACES, type Face, clearFeedback, feedbackText, findFeedback, hasSeenIntro, loadFeedback, loadLabStars, markIntroSeen, recordLabClear, saveFeedback } from './storage';
import type { LabGame, LabStage, LabStars } from './types';

type View = { name: 'list' } | { name: 'game'; id: string } | { name: 'play'; id: string; index: number } | { name: 'ratings' };

const accent = (game: LabGame) => ({ '--lab2-color': game.color }) as CSSProperties;

/** The whole 실험실: game list, stage lists, play, ratings. Loaded only when the lab is opened. */
export default function LabApp({ onExit }: { onExit: () => void }) {
  const [games, setGames] = useState<LabGame[] | null>(null);
  const [view, setView] = useState<View>({ name: 'list' });
  const [, refresh] = useReducer((x: number) => x + 1, 0);
  const dev = isLabDev();
  useEffect(() => {
    let live = true;
    loadLabGames(dev).then((g) => live && setGames(g), () => live && setGames([]));
    return () => {
      live = false;
    };
  }, [dev]);

  // The phone's back button inside the lab; on the lab's front page the app's own handler takes over.
  useBackButton(view.name === 'list' ? null : () => {
    if (view.name === 'play') refresh();
    setView(view.name === 'play' ? { name: 'game', id: view.id } : { name: 'list' });
  }, 1);

  if (!games) return <main className="lab2 lab2-page"><p className="lab2-loading">실험실 문을 여는 중…</p></main>;
  const game = 'id' in view ? games.find((g) => g.id === view.id) : undefined;

  if (view.name === 'ratings') return <Ratings games={games} onBack={() => setView({ name: 'list' })} />;
  if (view.name === 'play' && game) {
    return (
      <LabPlay
        key={`${game.id}:${view.index}`}
        game={game}
        index={view.index}
        onList={() => {
          refresh();
          setView({ name: 'game', id: game.id });
        }}
        onIndex={(index) => setView({ name: 'play', id: game.id, index })}
      />
    );
  }
  if (view.name === 'game' && game) return <StageList game={game} onBack={() => setView({ name: 'list' })} onPick={(index) => setView({ name: 'play', id: game.id, index })} />;

  return (
    <main className="lab2 lab2-page">
      <header className="lab2-head">
        <IconButton icon="back" onClick={onExit} label="노선도로" />
        <h1>🧪 실험실</h1>
        <ThemeToggle />
      </header>
      <ArtImage id="shared/lab" format="header" themed className="travel-cover" sizes="(max-width: 760px) calc(100vw - 32px), 728px" />
      <p className="lab2-lead">아직 만들고 있는 새 게임들이에요. 해 보고 얼굴로 알려 주세요!</p>
      {games.length === 0 ? (
        <p className="lab2-empty">지금은 실험 중인 게임이 없어요. 곧 새 게임이 와요!</p>
      ) : (
        <ul className="lab2-cards">
          {games.map((g) => {
            const stars = loadLabStars(g.id);
            const done = g.stages.filter((s) => stars[s.id]).length;
            return (
              <li key={g.id} className="lab2-card" style={accent(g)}>
                <button className="lab2-card-open" onClick={() => setView({ name: 'game', id: g.id })} aria-label={`${g.title}, 깬 판 ${done}/${g.stages.length}`}>
                  {isHidden(g.id) ? <span className="lab2-emoji" aria-hidden>{g.emoji}</span> :
                    <ArtImage id={`lab/${g.id}-cover`} format="lab" className="lab2-cover"
                      sizes="(max-width: 520px) 150px, 120px" fallback={<span className="lab2-emoji" aria-hidden>{g.emoji}</span>} />}
                  <span className="lab2-card-text">
                    <strong>
                      {g.title}
                      {isHidden(g.id) && <em className="lab2-devtag">개발용</em>}
                    </strong>
                    <span>{g.blurb}</span>
                  </span>
                  <span className="lab2-card-count">
                    {done}/{g.stages.length}
                  </span>
                </button>
                <Feedback game={g} compact />
              </li>
            );
          })}
        </ul>
      )}
      <button className="secondary lab2-ratings-btn" onClick={() => setView({ name: 'ratings' })}>
        <Icon name="rating" /> 평가 모아 보기
      </button>
    </main>
  );
}

/** Stage buttons grouped by chapter. Every lab stage is open: the lab is for trying things. */
function StageList({ game, onBack, onPick }: { game: LabGame; onBack: () => void; onPick: (index: number) => void }) {
  const stars = loadLabStars(game.id);
  const [help, setHelp] = useState(() => !!game.intro && !hasSeenIntro(game.id));
  const chapters = [...new Set(game.stages.map((s) => s.chapter))];
  const firstOpen = game.stages.findIndex((s) => !stars[s.id]);
  const list = useRef<HTMLElement>(null);
  // Coming back from a stage deep in the game: show the next stage instead of the top of the list.
  useLayoutEffect(() => {
    const card = firstOpen < 0 ? null : list.current?.querySelector<HTMLElement>(`[data-stage-index="${firstOpen}"]`);
    if (!card) return;
    const box = card.getBoundingClientRect();
    if (box.bottom > window.innerHeight - 96) window.scrollTo({ top: window.scrollY + box.top - window.innerHeight / 2 + box.height / 2, behavior: 'instant' });
    // Only on arrival.
  }, []);
  return (
    <main className="lab2 lab2-page lab2-list" style={accent(game)} ref={list}>
      <header className="lab2-head">
        <IconButton icon="back" onClick={onBack} label="실험실로" />
        <h1>
          <span aria-hidden>{game.emoji}</span> {game.title}
        </h1>
        {game.intro && (
          <IconButton icon="help" className="lab2-q" onClick={() => setHelp(true)} label="규칙 보기" />
        )}
      </header>
      {chapters.map((c) => (
        <section key={c} className="lab2-chapter">
          <h2>{c}</h2>
          <div className="lab2-stages">
            {game.stages.map((s, i) =>
              s.chapter !== c ? null : (
                <button key={s.id} data-stage-index={i} className={`lab2-stage-btn${stars[s.id] ? ' done' : ''}${i === firstOpen ? ' next' : ''}`} onClick={() => onPick(i)} aria-label={`${i + 1}. ${s.title}${stars[s.id] ? `, 별 ${stars[s.id]}개` : ''}`}>
                  <b>{i + 1}</b>
                  <span>{s.title}</span>
                  <StarRow count={stars[s.id] ?? 0} />
                </button>
              ),
            )}
          </div>
        </section>
      ))}
      {firstOpen >= 0 && (
        <div className="lab2-next">
          <button className="primary" onClick={() => onPick(firstOpen)} aria-label={`다음 판 바로 하기: ${firstOpen + 1}. ${game.stages[firstOpen].title}`}>
            <span aria-hidden>▶</span> {firstOpen + 1} <span className="lab2-next-title">{game.stages[firstOpen].title}</span>
          </button>
        </div>
      )}
      {help && game.intro && (
        <Sheet
          title={`${game.emoji} ${game.title}`}
          onClose={() => {
            markIntroSeen(game.id);
            setHelp(false);
          }}
        >
          {!isHidden(game.id) && <ArtImage id={`lab/${game.id}-cover`} format="lab" className="lab2-intro-cover" sizes="300px" />}
          <p className="lab2-intro">{game.intro}</p>
        </Sheet>
      )}
    </main>
  );
}

/** Catches a crashing experiment so the rest of the lab keeps working. */
class GameBoundary extends Component<{ children: ReactNode; onBack: () => void }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="lab2-broken">
        <p>앗, 이 게임이 아직 고장 났어요.</p>
        <button className="primary" onClick={this.props.onBack}>
          돌아가기
        </button>
      </div>
    );
  }
}

function LabPlay({ game, index, onList, onIndex }: { game: LabGame; index: number; onList: () => void; onIndex: (i: number) => void }) {
  const stage = game.stages[index];
  const [run, setRun] = useState(0);
  const [cleared, setCleared] = useState<LabStars | null>(null);
  const [help, setHelp] = useState(false);
  const done = useRef(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  if (!stage) return null;
  const hasNext = index + 1 < game.stages.length;
  const next = () => (hasNext ? onIndex(index + 1) : onList());
  const onCleared = (stars: LabStars, cardDelayMs = 0) => {
    if (done.current) return;
    done.current = true;
    const s = Math.max(1, Math.min(3, Math.round(stars))) as LabStars;
    // Saved now; only the card waits for the game's celebration.
    recordLabClear(game.id, stage.id, s);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = () => {
      if (!reduced) {
        for (let i = 1; i <= s; i++) timers.current.push(window.setTimeout(() => play(`star${i}` as 'star1'), 120 * i));
      }
      setCleared(s);
    };
    if (cardDelayMs > 0) timers.current.push(window.setTimeout(show, cardDelayMs));
    else show();
  };
  const retry = () => {
    done.current = false;
    setCleared(null);
    setRun((r) => r + 1);
  };
  const Screen = game.Screen;
  return (
    <main className="lab2 lab2-play" style={accent(game)} data-lab-game={game.id}>
      <header className="lab2-head lab2-play-head">
        <IconButton icon="back" onClick={onList} label="스테이지 고르기" />
        <h1>
          <span aria-hidden>{game.emoji}</span> {stage.title}
        </h1>
        <span className="lab2-pill">
          {index + 1}/{game.stages.length}
        </span>
        {game.intro && (
          <IconButton icon="help" className="lab2-q" onClick={() => setHelp(true)} label="규칙 보기" />
        )}
      </header>
      <div className="lab2-stage">
        <GameBoundary onBack={onList}>
          <Suspense fallback={<p className="lab2-loading">게임을 불러오는 중…</p>}>
            <Screen key={`${stage.id}:${run}`} stage={stage} hasNext={hasNext} onCleared={onCleared} onNext={next} onBack={onList} />
          </Suspense>
        </GameBoundary>
      </div>
      {cleared && <ClearCard game={game} stage={stage} stars={cleared} hasNext={hasNext} onNext={next} onRetry={retry} onList={onList} />}
      {help && game.intro && (
        <Sheet title={`${game.emoji} ${game.title}`} onClose={() => setHelp(false)}>
          {!isHidden(game.id) && <ArtImage id={`lab/${game.id}-cover`} format="lab" className="lab2-intro-cover" sizes="300px" />}
          <p className="lab2-intro">{game.intro}</p>
        </Sheet>
      )}
    </main>
  );
}

/** Pinned to the bottom of the screen over the board: nothing to scroll to. */
function ClearCard({ game, stage, stars, hasNext, onNext, onRetry, onList }: { game: LabGame; stage: LabStage; stars: LabStars; hasNext: boolean; onNext: () => void; onRetry: () => void; onList: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  return (
    <section className="lab2-clear" role="dialog" aria-label="스테이지 완료">
      <div className="lab2-clear-top">
        <CompletionStamp />
        <StarRow count={stars} className="result-stars lab2-clear-stars" />
        <strong>{stars === 3 ? '완벽해요!' : '해냈어요!'}</strong>
      </div>
      <div className="lab2-clear-actions">
        <button className="secondary" onClick={onRetry}>
          다시
        </button>
        <button className="secondary" onClick={onList}>
          목록
        </button>
        <button ref={first} className="primary" onClick={onNext}>
          {hasNext ? '다음 →' : '끝! 목록'}
        </button>
      </div>
      <Feedback game={game} stage={stage} />
    </section>
  );
}

function RatingFace({ face }: { face: Face }) {
  const mouth = { good: 'M7 13q5 9 10 0Z', meh: 'M8 15h8', bad: 'M8 17q4-6 8 0' }[face];
  return <svg viewBox="0 0 24 24" className="lab2-face-art" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#f8d88f" stroke="#78563a" strokeWidth="1.5" />
    <path d="M8 9h.01m8 0h.01" stroke="#4d3a30" strokeWidth="2.4" strokeLinecap="round" />
    <path d={mouth} fill={face === 'good' ? '#78563a' : 'none'} stroke="#78563a" strokeWidth="1.5" strokeLinecap="round" />
  </svg>;
}

/** 3 faces + an optional short memo. One rating per game (card) or per stage (clear card). */
function Feedback({ game, stage, compact }: { game: LabGame; stage?: LabStage; compact?: boolean }) {
  const [entry, setEntry] = useState(() => findFeedback(game.id, stage?.id));
  const [memoOpen, setMemoOpen] = useState(false);
  const [memo, setMemo] = useState(entry?.memo ?? '');
  const save = (face: Face, text = entry?.memo) => {
    play('pop');
    setEntry(saveFeedback({ game: game.id, gameTitle: game.title, stage: stage?.id, stageTitle: stage?.title, face, memo: text }));
  };
  return (
    <div className={`lab2-feedback${compact ? ' compact' : ''}`}>
      <span className="lab2-feedback-q">{stage ? '이 판 어땠어요?' : '이 게임 어때요?'}</span>
      <div className="lab2-faces" role="group" aria-label={stage ? '이 판 평가' : `${game.title} 평가`}>
        {FACES.map((f) => (
          <button key={f.id} className="lab2-face" aria-pressed={entry?.face === f.id} onClick={() => save(f.id)} aria-label={f.label} title={f.label}>
            <RatingFace face={f.id} />
            {!compact && <small>{f.label}</small>}
          </button>
        ))}
        {entry && !memoOpen && (
          <button className="lab2-memo-btn" onClick={() => setMemoOpen(true)}>
            {entry.memo ? '✏️ 메모' : '✏️ 한 줄'}
          </button>
        )}
      </div>
      {memoOpen && entry && (
        <form
          className="lab2-memo"
          onSubmit={(e) => {
            e.preventDefault();
            save(entry.face, memo);
            setMemoOpen(false);
          }}
        >
          <input value={memo} maxLength={80} onChange={(e) => setMemo(e.target.value)} placeholder="한 줄로 말해 줘요" aria-label="한 줄 메모" autoFocus />
          <button className="primary" type="submit">
            저장
          </button>
        </form>
      )}
    </div>
  );
}

function Ratings({ games, onBack }: { games: LabGame[]; onBack: () => void }) {
  const [, refresh] = useReducer((x: number) => x + 1, 0);
  const [copied, setCopied] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const entries = loadFeedback();
  const text = feedbackText(entries, (id) => loadLabStars(id));
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      area.current?.select();
      try { ok = document.execCommand?.('copy') ?? false; } catch { ok = false; }
    }
    if (ok) setCopied(true);
    else area.current?.select();
  };
  return (
    <main className="lab2 lab2-page lab2-ratings">
      <header className="lab2-head">
        <IconButton icon="back" onClick={onBack} label="실험실로" />
        <h1><Icon name="rating" /> 평가 모아 보기</h1>
      </header>
      {entries.length ? <>
        <p className="lab2-lead">
          평가 {entries.length}개 · 게임 {games.length}개. 복사해서 Claude에게 붙여 넣으면 돼요.
        </p>
        <textarea ref={area} className="lab2-ratings-text" readOnly value={text} aria-label="평가 글" onFocus={(e) => e.currentTarget.select()} />
        <div className="lab2-ratings-actions">
          <button className="primary" onClick={copy}>
            {copied ? '복사했어요 ✓' : '복사하기'}
          </button>
          <button className="secondary" onClick={() => {
            if (window.confirm('평가를 모두 지울까요?')) {
              clearFeedback();
              setCopied(false);
              refresh();
            }
          }}>
            모두 지우기
          </button>
        </div>
      </> : (
        <div className="lab2-ratings-empty">
          <ArtImage id="shared/guide-thinking" format="host" sizes="56px" />
          <p role="status">아직 평가가 없어요.</p>
        </div>
      )}
    </main>
  );
}

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="lab2-sheet-back" onClick={onClose}>
      <section className="lab2-sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <button className="primary" onClick={onClose} autoFocus>
          알겠어요
        </button>
      </section>
    </div>
  );
}
