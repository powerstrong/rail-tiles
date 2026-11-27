import { lazy } from 'react';
import type { LabGame } from '../../types';
import { PUZZLES, type TentsStageData } from './puzzles';

/** A 숲속 캠핑 stage: the board rows (see model.ts for the letters), tips, helper and look. */
export type TentsStage = TentsStageData;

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
    '🌳⛺  나무마다 바로 옆(위·아래·양옆)에 텐트 하나!\n' +
    '⛺🚫⛺  텐트끼리는 붙으면 안 돼요. 대각선도!\n' +
    '2️⃣  줄 끝 숫자 = 그 줄의 텐트 수\n' +
    '\n' +
    '⛺ 를 고르고 누르면 텐트, ✕ 를 고르면 풀밭. 쭉 끌면 ✕ 가 한꺼번에!',
};

export default game;
