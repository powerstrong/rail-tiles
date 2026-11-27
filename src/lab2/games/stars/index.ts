import { lazy } from 'react';
import type { LabGame } from '../../types';
import { type StarsStage, stages } from './stages';

/** 한붓 별자리: draw every line of a constellation once, without lifting your finger. */
const game: LabGame<StarsStage> = {
  id: 'stars',
  title: '한붓 별자리',
  blurb: '손을 떼지 않고 별자리 선을 한 번에 그려요.',
  color: '#5b5bd6',
  emoji: '✨',
  order: 45,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '별을 누르고 선을 따라 쭉 그어요.\n' +
    '모든 선을 딱 한 번씩 지나가면 별자리 완성!\n' +
    '이미 그린 선은 다시 못 지나가요.\n' +
    '막히면 시작하는 별을 바꿔 봐요.\n' +
    '두 줄로 된 선은 두 번 지나가야 해요.',
};

export default game;
