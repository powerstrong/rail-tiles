import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';
import { PUZZLES } from './puzzles';

/** A 숲속 캠핑 stage: the board rows ('T' tree, 'A' answer tent, '.' grass) and an optional rule tip. */
export interface TentsStage extends LabStage {
  grid: readonly string[];
  tip?: string;
}

const game: LabGame<TentsStage> = {
  id: 'tents',
  title: '숲속 캠핑',
  blurb: '숫자를 보고 나무 옆에 텐트를 쳐요.',
  color: '#3f8f4e',
  emoji: '⛺',
  order: 20,
  stages: PUZZLES,
  Screen: lazy(() => import('./Screen')),
  intro:
    '나무 🌳 마다 텐트 ⛺ 를 하나씩 쳐 줘요.\n' +
    '텐트는 나무 바로 옆(위·아래·왼쪽·오른쪽)에 있어요.\n' +
    '텐트끼리는 붙으면 안 돼요. 대각선도 안 돼요!\n' +
    '줄 끝의 숫자는 그 줄에 있는 텐트 수예요.\n' +
    '칸을 누르면 ✕ → ⛺ → 빈칸 순서로 바뀌어요. 쭉 끌면 ✕ 를 한꺼번에 칠 수 있어요.\n' +
    '다 찬 숫자를 누르면 남은 칸이 모두 ✕ 가 돼요.\n' +
    '힌트 없이 풀면 별 3개!',
};

export default game;
