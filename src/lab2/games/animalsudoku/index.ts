import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * 동물 친구 스도쿠: picture sudoku with animal friends instead of numbers.
 * 4×4 boards (2×2 rooms), then 6×6 boards (2×3 rooms). Stages 4-15 come from
 * scripts/lab2-animalsudoku-gen.ts; every stage is checked in model.test.ts
 * (one answer, solvable by looking only, no guessing).
 */
export interface AnimalSudokuStage extends LabStage {
  /** Board side: 4 or 6. */
  n: 4 | 6;
  /** One char per cell, row by row: '.' empty, '1'..'n' an animal. */
  puzzle: string;
  /** Which animal art each symbol uses (index into ANIMALS in art.tsx). */
  animals: readonly number[];
  /** A short tip shown before the first move (teaching stages). */
  tip?: string;
}

const CH1 = '1장 · 줄마다 하나씩';
const CH2 = '2장 · 여섯 친구';
const CH3 = '3장 · 동물 마을 잔치';
const FOUR = [0, 1, 2, 3] as const;
const FOUR_B = [4, 5, 0, 3] as const;
const SIX = [0, 1, 2, 3, 4, 5] as const;

const stages: AnimalSudokuStage[] = [
  { id: 's1', title: '가로줄', chapter: CH1, n: 4, animals: FOUR, puzzle: '123..4122.4343.1', tip: '가로줄에 친구들이 한 번씩! 빈 칸에 빠진 친구를 놓아요.' },
  { id: 's2', title: '세로줄', chapter: CH1, n: 4, animals: FOUR, puzzle: '..343412214343..', tip: '세로줄에도 친구들이 한 번씩 있어요. 위아래를 봐요!' },
  { id: 's3', title: '네모 방', chapter: CH1, n: 4, animals: FOUR, puzzle: '.2.43412.1.34321', tip: '색이 같은 네모 방에도 친구들이 한 번씩!' },
  { id: 's4', title: '셋 다 보기', chapter: CH1, n: 4, animals: FOUR, puzzle: '.21.41....411.23', tip: '가로, 세로, 방을 모두 살펴봐요.' },
  { id: 's5', title: '반쯤 비었어요', chapter: CH1, n: 4, animals: FOUR, puzzle: '.23.43.12.4.....', tip: '쉬운 칸부터 하나씩 채워요.' },
  { id: 's6', title: '새 친구들', chapter: CH2, n: 4, animals: FOUR_B, puzzle: '2.3..1..1..2....' },
  { id: 's7', title: '여섯 친구', chapter: CH2, n: 6, animals: SIX, puzzle: '35.6.14.152.14.2.662.154.14.62.364..', tip: '이제 여섯 친구! 방은 가로로 길쭉해요.' },
  { id: 's8', title: '긴 방', chapter: CH2, n: 6, animals: SIX, puzzle: '4..52..23.41.3526.64..1..164..25..36' },
  { id: 's9', title: '숲속 길', chapter: CH2, n: 6, animals: SIX, puzzle: '314..2.624.324..56.51.3......1..6..5' },
  { id: 's10', title: '연못가', chapter: CH2, n: 6, animals: SIX, puzzle: '423.15...4.2...5...1...4.31.4.64.1..' },
  { id: 's11', title: '꽃밭', chapter: CH3, n: 6, animals: SIX, puzzle: '1..2...3546...61454.1.......16....2.' },
  { id: 's12', title: '풍선 가게', chapter: CH3, n: 6, animals: SIX, puzzle: '.....2....5.32..1...53241...4...256.' },
  { id: 's13', title: '케이크', chapter: CH3, n: 6, animals: SIX, puzzle: '.1.23..3..46..561......23.......6..1' },
  { id: 's14', title: '불꽃놀이', chapter: CH3, n: 6, animals: SIX, puzzle: '.6..5.4..16....5.2.4..1..26...5.....' },
  { id: 's15', title: '큰 잔치', chapter: CH3, n: 6, animals: SIX, puzzle: '2..5..4.....15.3..6...25.......6..1.' },
];

const game: LabGame<AnimalSudokuStage> = {
  id: 'animalsudoku',
  title: '동물 친구 스도쿠',
  blurb: '줄마다, 방마다 동물 친구가 한 번씩!',
  color: '#e07a3f',
  emoji: '🐱',
  order: 30,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '아래에서 동물 친구를 고르고 빈 칸을 눌러요.\n가로줄, 세로줄, 색이 같은 네모 방에 친구들이 딱 한 번씩 있어야 해요.\n같은 친구가 겹치면 빨갛게 흔들려요.\n✏️ 연필을 켜면 작은 점으로 "여기일까?" 메모를 할 수 있어요.\n힌트 없이 풀면 별 3개!',
};

export default game;
