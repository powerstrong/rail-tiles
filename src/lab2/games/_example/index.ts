import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * The example lab game: documents the contract. Hidden from players because its id starts
 * with `_` (open the lab with `?labdev=1` to see it). Copy this folder to start a new game:
 *   src/lab2/games/<id>/index.ts   default-export the LabGame (metadata + stages, no heavy code)
 *   src/lab2/games/<id>/Screen.tsx the play screen (default export), loaded lazily
 *   src/lab2/games/<id>/model.ts   pure rules + solver, tested by model.test.ts
 */
export interface ExampleStage extends LabStage {
  /** Board side length in tiles. */
  size: number;
}

const stages: ExampleStage[] = [
  { id: 's1', title: '세 칸씩', chapter: '불 켜기', size: 3 },
  { id: 's2', title: '네 칸씩', chapter: '불 켜기', size: 4 },
  { id: 's3', title: '다섯 칸씩', chapter: '불 켜기', size: 5 },
];

const game: LabGame<ExampleStage> = {
  id: '_example',
  title: '예시: 불 켜기',
  blurb: '모든 칸을 눌러 불을 켜요.',
  color: '#2f7f78',
  emoji: '💡',
  order: 999,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro: '칸을 누르면 불이 켜져요.\n모든 칸을 켜면 성공!\n한 번씩만 누르면 별 3개예요.',
};

export default game;
