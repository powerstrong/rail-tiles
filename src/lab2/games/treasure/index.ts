import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';
import type { Level, Puzzle } from './model';
import { PUZZLES } from './puzzles';

/** 보물섬 탐험: dig sand, numbers count the crabs around, flag every crab. No guessing needed. */
export interface TreasureStage extends LabStage, Puzzle {
  level: Level;
  /** Short teaching line shown in the status while playing. */
  tip?: string;
  /** Clears only when every crab also has a 🚩 (teaches flags). */
  needFlags?: boolean;
  /** Hints are free (practice chapter). */
  freeHints?: boolean;
  /** Shows the two-numbers-together reasoning by itself the first time it is needed. */
  guide?: boolean;
  /** A special find that pops out of the chest on clear. */
  find?: { emoji: string; name: string };
}

const CH1 = '1장 · 모래사장에서 배워요';
const CH2 = '2장 · 야자수 섬';
const CH3 = '3장 · 해적 동굴';

type Meta = Omit<TreasureStage, keyof Puzzle | 'level' | 'id'>;
const META: Meta[] = [
  { title: '첫 삽', chapter: CH1, freeHints: true, tip: '숫자 = 둘레 8칸의 꽃게 수' },
  { title: '깃발 꽂기', chapter: CH1, freeHints: true, needFlags: true, tip: '꽃게 자리를 꾹 누르면 🚩 깃발!' },
  { title: '다 찾은 숫자', chapter: CH1, freeHints: true, tip: '꽃게를 다 찾은 숫자 옆은 안전!' },
  { title: '한 번에 파기', chapter: CH1, freeHints: true, tip: '🚩가 다 꽂힌 숫자를 누르면 옆 모래가 한 번에!' },
  { title: '구석 꽃게', chapter: CH1, freeHints: true, tip: '막히면 💡 힌트! 이유도 알려 줘요', find: { emoji: '🐚', name: '예쁜 소라' } },
  { title: '야자수 그늘', chapter: CH2 },
  { title: '코코넛 길', chapter: CH2 },
  { title: '갈매기 언덕', chapter: CH2 },
  { title: '숫자 둘이 함께', chapter: CH2, guide: true, tip: '숫자 둘을 같이 볼 때가 와요. 막히면 보여 줄게요!' },
  { title: '등대 아래', chapter: CH2, guide: true, find: { emoji: '🦪', name: '진주' } },
  { title: '동굴 입구', chapter: CH3, guide: true },
  { title: '박쥐 굴', chapter: CH3 },
  { title: '보석 샘', chapter: CH3, find: { emoji: '💎', name: '보석' } },
  { title: '해골 바위', chapter: CH3 },
  { title: '보물 상자 방', chapter: CH3, find: { emoji: '👑', name: '해적 왕관' } },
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
    '❌ 표시부터 모래를 파요.\n숫자는 그 칸 둘레 8칸에 숨은 꽃게 수예요.\n꽃게 자리는 꾹 누르거나 🚩 버튼을 켜고 눌러 깃발을 꽂아요.\n🚩가 다 꽂힌 숫자를 누르면 옆 모래가 한 번에 파져요.\n꽃게 아닌 모래를 다 파면 보물 발견! 찍지 않아도 다 풀려요.\n💡 힌트는 이유도 알려 줘요. 1장은 힌트가 공짜!\n물리거나 힌트를 많이 쓰면 별이 줄어요.',
};

export default game;
