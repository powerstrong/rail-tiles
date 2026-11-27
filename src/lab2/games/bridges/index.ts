import { lazy } from 'react';
import type { LabGame } from '../../types';
import { type BridgesStage, STAGES } from './stages';

export type { BridgesStage } from './stages';

const game: LabGame<BridgesStage> = {
  id: 'bridges',
  title: '섬 다리 놓기',
  blurb: '숫자만큼 다리를 놓아 섬을 모두 이어요.',
  color: '#2f8fc4',
  emoji: '🌉',
  order: 30,
  stages: STAGES,
  Screen: lazy(() => import('./Screen')),
  intro:
    '섬에 적힌 숫자만큼 다리를 놓아요.\n섬에서 옆 섬으로 끌거나, 섬 두 개를 차례로 누르면 다리가 생겨요.\n한 번 더 이으면 다리가 두 개가 돼요.\n다리를 누르면 하나씩 빠져요.\n다리는 곧게만, 서로 엇갈리거나 바위를 넘을 수 없어요.\n? 섬은 다리가 하나 이상이면 몇 개든 돼요.\n작은 점은 아직 필요한 다리 수예요.\n모든 섬이 하나로 이어지면 성공!',
};

export default game;
