import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * 동물 친구 스도쿠: picture sudoku with animal friends instead of numbers.
 * 6 chapters of 5: 4×4 boards (2×2 rooms), 6×6 boards (2×3 rooms), tall 3×2 rooms, free-shape
 * rooms (5×5 and 6×6), a party chapter with a new set of friends on every board, and diagonals.
 * Stages 4-30 come from scripts/lab2-animalsudoku-gen.ts; every stage is checked in model.test.ts
 * (one answer, solvable by looking only, no guessing).
 */
export interface AnimalSudokuStage extends LabStage {
  /** Board side: 4, 5 or 6. */
  n: 4 | 5 | 6;
  /** One char per cell, row by row: '.' empty, '1'..'n' an animal. */
  puzzle: string;
  /** Which animal art each symbol uses (index into ANIMALS in art.tsx). */
  animals: readonly number[];
  /** 6×6 only: rooms are 3 tall × 2 wide. */
  tall?: boolean;
  /** Free-shape rooms: one letter per cell ('a' = room 1). */
  rooms?: string;
  /** Both diagonals need every friend once too. */
  diag?: boolean;
  /** A short tip shown before the first move (teaching stages). */
  tip?: string;
  /** Emoji that bursts out when the board is solved (the stage's theme). */
  deco?: string;
  /** Last stage of a chapter: the friend whose sticker the child gets (index into ANIMALS). */
  sticker?: number;
}

const CH1 = '1장 · 줄마다 하나씩';
const CH2 = '2장 · 여섯 친구';
const CH3 = '3장 · 키다리 방';
const CH4 = '4장 · 구불구불 방';
const CH5 = '5장 · 동물 마을 잔치';
const CH6 = '6장 · 별빛 축제';
const FOUR = [0, 1, 2, 3] as const;
const FOUR_B = [4, 5, 0, 3] as const;
const SIX = [0, 1, 2, 3, 4, 5] as const;
const TALL = [6, 7, 0, 1, 3, 5] as const;
const FIVE = [8, 9, 2, 3, 4] as const;
const JIG = [8, 9, 2, 3, 4, 6] as const;

export const stages: AnimalSudokuStage[] = [
  { id: 's1', title: '가로줄', chapter: CH1, n: 4, animals: FOUR, puzzle: '123..4122.4343.1', tip: '가로줄에 친구들이 한 번씩! 빈칸에 빠진 친구를 놓아요.' },
  { id: 's2', title: '세로줄', chapter: CH1, n: 4, animals: FOUR, puzzle: '..343412214343..', tip: '세로줄에도 친구들이 한 번씩 있어요. 위아래를 봐요!' },
  { id: 's3', title: '네모 방', chapter: CH1, n: 4, animals: FOUR, puzzle: '.2.43412.1.34321', tip: '굵은 선 안의 방에도 친구들이 한 번씩!' },
  { id: 's4', title: '셋 다 보기', chapter: CH1, n: 4, animals: FOUR, puzzle: '.21.41....411.23', tip: '가로, 세로, 방을 모두 살펴봐요.' },
  { id: 's5', title: '반쯤 비었어요', chapter: CH1, n: 4, animals: FOUR, puzzle: '.23.43.12.4.....', tip: '쉬운 칸부터 하나씩 채워요.', sticker: 0 },
  { id: 's6', title: '새 친구들', chapter: CH2, n: 4, animals: FOUR_B, puzzle: '2.3..1..1..2....', tip: '개구리와 펭귄이 놀러 왔어요!' },
  { id: 's7', title: '여섯 친구', chapter: CH2, n: 6, animals: SIX, puzzle: '35.6.14.152.14.2.662.154.14.62.364..', tip: '이제 여섯 친구! 방은 가로로 길쭉해요.' },
  { id: 's8', title: '긴 방', chapter: CH2, n: 6, animals: SIX, puzzle: '4..52..23.41.3526.64..1..164..25..36' },
  { id: 's9', title: '숲속 길', chapter: CH2, n: 6, animals: SIX, puzzle: '314..2.624.324..56.51.3......1..6..5', deco: '🌳' },
  { id: 's10', title: '연못가', chapter: CH2, n: 6, animals: SIX, puzzle: '423.15...4.2...5...1...4.31.4.64.1..', deco: '💧', sticker: 5 },
  { id: 't1', title: '키다리 방', chapter: CH3, n: 6, tall: true, animals: TALL, puzzle: '6.14.2.1..6352.31.2..6311.3245.54.2.', tip: '방이 세로로 길쭉해요! 새 친구 돼지와 판다도 왔어요.' },
  { id: 't2', title: '돼지네 집', chapter: CH3, n: 6, tall: true, animals: TALL, puzzle: '246...5.42...1.5244.1...1254.3.52.4.', deco: '🏠' },
  { id: 't3', title: '대나무 숲', chapter: CH3, n: 6, tall: true, animals: TALL, puzzle: '35.1622..35..1.5.45.3.1..65.4.4.....', deco: '🎋' },
  { id: 't4', title: '높은 나무', chapter: CH3, n: 6, tall: true, animals: TALL, puzzle: '3...6.142.352....4623.....14..4..2..', deco: '🌲' },
  { id: 't5', title: '키다리 탑', chapter: CH3, n: 6, tall: true, animals: TALL, puzzle: '.....43.2..15..1.31.3.......32436.1.', deco: '🗼', sticker: 7 },
  { id: 'j1', title: '구불구불', chapter: CH4, n: 5, rooms: 'aaabbaacbbdcccbddceeddeee', animals: FIVE, puzzle: '.1.54.51235234.1.5322..1.', tip: '다섯 친구! 방 모양이 구불구불해요. 굵은 선 안이 한 방이에요.' },
  { id: 'j2', title: '코알라 나무', chapter: CH4, n: 5, rooms: 'aabbbaaabbcdddeccddecceee', animals: FIVE, puzzle: '..2412..53.14..13..44.31.', deco: '🌿' },
  { id: 'j3', title: '사자 굴', chapter: CH4, n: 5, rooms: 'aaabbaacbbdccbedcceedddee', animals: FIVE, puzzle: '3...454.2....152.4.1.3..2', deco: '🪨' },
  { id: 'j4', title: '조각 퍼즐', chapter: CH4, n: 6, rooms: 'aabcccaabcccaabdddeebbbdeefffdeefffd', animals: JIG, puzzle: '......6152..5..4.3156342.4..51.641.5', tip: '여섯 칸짜리 구불구불 방! 방마다 색이 달라요.', deco: '🧩' },
  { id: 'j5', title: '미로 방', chapter: CH4, n: 6, rooms: 'aabbccabbbccaabddcaddddceeefffeeefff', animals: JIG, puzzle: '.1..4563..1......64.51..12635.....61', deco: '🌀', sticker: 8 },
  { id: 's11', title: '꽃밭', chapter: CH5, n: 6, animals: [2, 3, 4, 6, 0, 1], puzzle: '1..2...3546...61454.1.......16....2.', tip: '잔치 날! 판마다 다른 친구들이 와요.', deco: '🌸' },
  { id: 's12', title: '풍선 가게', chapter: CH5, n: 6, animals: [5, 7, 8, 9, 0, 3], puzzle: '.....2....5.32..1...53241...4...256.', deco: '🎈' },
  { id: 's13', title: '케이크', chapter: CH5, n: 6, animals: [6, 2, 1, 3, 9, 5], puzzle: '.1.23..3..46..561......23.......6..1', deco: '🎂' },
  { id: 's14', title: '불꽃놀이', chapter: CH5, n: 6, animals: [7, 5, 8, 0, 4, 9], puzzle: '.6..5.4..16....5.2.4..1..26...5.....', deco: '🎆' },
  { id: 's15', title: '큰 잔치', chapter: CH5, n: 6, animals: [9, 6, 7, 8, 0, 2], puzzle: '2..5..4.....15.3..6...25.......6..1.', deco: '🎉', sticker: 9 },
  { id: 'x1', title: '반짝 대각선', chapter: CH6, n: 4, diag: true, animals: [0, 7, 4, 3], puzzle: '.34....2.21..12.', tip: '✨ 반짝이는 대각선 두 줄에도 친구가 한 번씩!', deco: '✨' },
  { id: 'x2', title: '별 두 줄', chapter: CH6, n: 6, diag: true, animals: [5, 6, 2, 9, 1, 4], puzzle: '..46...36....51324..2..116.2....3.5.', tip: '6×6에도 대각선! 줄, 방, 대각선을 모두 봐요.', deco: '⭐' },
  { id: 'x3', title: '은하수 방', chapter: CH6, n: 6, rooms: 'aabcccaabbbcaadbbcdddddceeefffeeefff', animals: [8, 3, 6, 0, 7, 5], puzzle: '24....3....4.....1...6..1.3.266.41..', deco: '🌌' },
  { id: 'x4', title: '키다리 별', chapter: CH6, n: 6, tall: true, animals: [1, 9, 4, 2, 8, 6], puzzle: '.1..3...1..2.3.2..4.......45..1....4', deco: '🌟' },
  { id: 'x5', title: '별빛 축제', chapter: CH6, n: 6, diag: true, animals: [0, 1, 2, 7, 8, 9], puzzle: '...16.1......4.63..6...4...3.....45.', deco: '🎇', sticker: 3 },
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
    '동물 친구를 고르고 빈칸을 눌러요.\n\n🐱🐶 🐰🐥\n🐰🐥 🐱🐶\n\n🐶🐱 🐥🐰\n🐥🐰 🐶🐱\n\n가로줄, 세로줄, 굵은 선 안의 방에 친구가 딱 한 번씩!\n겹치면 빨갛게 흔들려요. 내가 놓은 친구를 두 번 누르면 빠져요.\n✏️ 연필: 작은 그림으로 "여기일까?" 메모해요.\n💡 힌트: 놓을 곳과 까닭을 알려 줘요.\n⭐⭐⭐ 겹침과 힌트가 모두 합쳐 한 번까지!',
};

export default game;
