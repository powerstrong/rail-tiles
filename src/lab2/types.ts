import type { ComponentType, LazyExoticComponent } from 'react';

/**
 * The 실험실 (lab) game contract. Every lab game is ONE folder `src/lab2/games/<id>/`
 * whose `index.ts` default-exports a `LabGame`. The registry finds it with
 * `import.meta.glob`, so adding a game never touches a shared file.
 * See docs/LAB2.md.
 */

/** Stars for one clear: 1, 2 or 3. */
export type LabStars = 1 | 2 | 3;

/** One stage. Games may extend it with their own puzzle data (`LabGame<MyStage>`). */
export interface LabStage {
  /** Unique within the game (progress is stored per game, so no prefix is needed). */
  id: string;
  /** Short Korean title shown on the stage button and in the play header. */
  title: string;
  /** Chapter heading the stage list groups stages under. */
  chapter: string;
}

/** What the lab hands a game's play screen. */
export interface LabScreenProps<S extends LabStage = LabStage> {
  stage: S;
  /**
   * Call exactly once when the stage is solved. The lab records the best stars,
   * plays the star sounds and shows the clear card (next / retry / back + feedback faces).
   * Call it the moment the stage is solved: the stars are saved at once, and `cardDelayMs`
   * holds back only the clear card, so a celebration can play and leaving early loses nothing.
   */
  onCleared: (stars: LabStars, cardDelayMs?: number) => void;
  /** To the next stage (or back to the stage list after the last one). */
  onNext: () => void;
  /** Back to this game's stage list. */
  onBack: () => void;
  hasNext: boolean;
}

export interface LabGame<S extends LabStage = LabStage> {
  /** Must equal the folder name. Ids starting with `_` are hidden unless `?labdev=1`. */
  id: string;
  /** Korean name on the lab card, e.g. '숫자 그림 퍼즐'. */
  title: string;
  /** One friendly line under the title. */
  blurb: string;
  /** Accent colour (CSS colour), used for the card and play header. */
  color: string;
  /** One emoji used as the game's icon. */
  emoji: string;
  /** Sort key on the lab list (smaller first). */
  order: number;
  stages: readonly S[];
  /** The play screen, loaded on demand: `lazy(() => import('./Screen'))`. */
  Screen: LazyExoticComponent<ComponentType<LabScreenProps<S>>>;
  /** How to play, in a few short sentences. Shown once on first visit and behind the "?" button. */
  intro?: string;
}
