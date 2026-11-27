import { lazy } from 'react';
import type { LabGame } from '../../types';
import { type StarsStage, stages } from './stages';

/** 한붓 별자리: draw every line of a constellation once, without lifting your finger. */
const game: LabGame<StarsStage> = {
  id: 'stars',
  title: '한붓 별자리',
  blurb: '별자리 선을 한 번씩, 한붓으로 그려요.',
  color: '#5b5bd6',
  emoji: '✨',
  order: 45,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '별을 누르고 선을 따라 쭉 그어요. 별을 차례로 눌러도 돼요.\n' +
    '모든 선을 딱 한 번씩 지나가면 별자리 완성!\n' +
    '막히면 ↶ 되돌리기로 한 칸씩 돌아가요.\n' +
    '막히거나 선 힌트를 쓰면 별이 줄어요. 한 번은 괜찮아요.',
};

export default game;
