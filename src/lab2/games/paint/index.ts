import { lazy } from 'react';
import type { LabGame } from '../../types';
import { stages, type PaintStage } from './stages';

export type { PaintStage } from './stages';

const game: LabGame<PaintStage> = {
  id: 'paint',
  title: '물감 병 정리',
  blurb: '물감을 부어서 병마다 한 가지 색으로 모아요.',
  color: '#d0569b',
  emoji: '🎨',
  order: 40,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '병을 누르고, 다른 병을 누르면 맨 위 물감이 부어져요.\n' +
    '같은 색 위나 빈 병에만 부을 수 있어요.\n' +
    '병마다 한 가지 색으로 꽉 채우면 성공!\n' +
    '적게 부을수록 별이 많아요. 막히면 ↶ 되돌리기.\n' +
    '💡 힌트를 쓰면 별은 2개까지예요.\n' +
    '❓ 물음표는 위의 물감을 부으면 보여요. 이름표 병에는 그 색만 들어가요.',
};

export default game;
