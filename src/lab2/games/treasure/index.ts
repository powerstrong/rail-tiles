import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';
import type { Level, Puzzle } from './model';
import { PUZZLES } from './puzzles';

/** 보물섬 탐험: dig sand, numbers count the crabs around, flag every crab. No guessing needed. */
export interface TreasureStage extends LabStage, Puzzle {
  level: Level;
  /** Short teaching line shown under the counter (chapter 1). */
  tip?: string;
}

const CH1 = '1장 · 모래사장에서 배워요';
const CH2 = '2장 · 야자수 섬';
const CH3 = '3장 · 해적 동굴';

const META: { title: string; chapter: string; tip?: string }[] = [
  { title: '첫 삽', chapter: CH1, tip: '숫자 = 둘레 8칸의 꽃게 수' },
  { title: '깃발 꽂기', chapter: CH1, tip: '꽃게 자리엔 🚩 깃발을 꽂아요' },
  { title: '다 찾은 숫자', chapter: CH1, tip: '꽃게를 다 찾은 숫자 옆은 안전!' },
  { title: '구석 꽃게', chapter: CH1, tip: '막히면 💡 힌트를 눌러요' },
  { title: '숫자 둘이 함께', chapter: CH1, tip: '옆 숫자 두 개를 같이 봐요' },
  { title: '야자수 그늘', chapter: CH2 },
  { title: '코코넛 길', chapter: CH2 },
  { title: '갈매기 언덕', chapter: CH2 },
  { title: '조개 해변', chapter: CH2 },
  { title: '등대 아래', chapter: CH2 },
  { title: '동굴 입구', chapter: CH3 },
  { title: '박쥐 굴', chapter: CH3 },
  { title: '보석 샘', chapter: CH3 },
  { title: '해골 바위', chapter: CH3 },
  { title: '보물 상자 방', chapter: CH3 },
];

export const stages: TreasureStage[] = PUZZLES.map((p, i) => ({ id: `t${i + 1}`, ...META[i], ...p }));

const game: LabGame<TreasureStage> = {
  id: 'treasure',
  title: '보물섬 탐험',
  blurb: '모래를 파고 숫자로 숨은 꽃게를 찾아요!',
  color: '#e08a2e',
  emoji: '🦀',
  order: 30,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '❌ 표시부터 모래를 파요.\n숫자는 그 칸 둘레 8칸에 숨은 꽃게 수예요.\n꽃게 자리엔 🚩 깃발 버튼을 켜고 꽂아요.\n꽃게 아닌 모래를 다 파면 보물 발견!\n찍지 않아도 숫자만 보면 다 풀려요.\n꽃게에 물리거나 힌트를 쓰면 별이 줄어요.',
};

export default game;
