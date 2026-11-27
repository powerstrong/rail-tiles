import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/** One garden: rows of '#' (lantern on), '.' (off), 'x' (mossy rock). `par` = fewest taps (checked in vitest). */
export interface LightsStage extends LabStage {
  rows: readonly string[];
  par: number;
  /** A short first-step tip shown in the status line until the first tap (chapter 1). */
  tip?: string;
}

const C1 = '1. 등불 끄는 법';
const C2 = '2. 넓어진 정원';
const C3 = '3. 큰 정원과 돌';

// Boards are built by scripts/lab2-lights-gen.ts and kept fixed here.
const stages: LightsStage[] = [
  { id: 's1', chapter: C1, title: '한 번 톡', rows: ['###'], par: 1, tip: '가운데 등불을 눌러 봐요' },
  { id: 's2', chapter: C1, title: '십자 모양', rows: ['.#.', '###', '.#.'], par: 1, tip: '누르면 위·아래·옆이 함께 바뀌어요' },
  { id: 's3', chapter: C1, title: '구석은 셋', rows: ['##.', '#..', '...'], par: 1, tip: '구석을 누르면 세 개만 바뀌어요' },
  { id: 's4', chapter: C1, title: '다시 켜져요', rows: ['##.', '..#', '##.'], par: 2, tip: '꺼진 등불도 다시 켜질 수 있어요' },
  { id: 's5', chapter: C1, title: '세 번 톡', rows: ['###', '#.#', '##.'], par: 3, tip: '구석부터 생각해 봐요' },
  { id: 's6', chapter: C2, title: '긴 정원', rows: ['###.', '##.#', '#..#'], par: 3 },
  { id: 's7', chapter: C2, title: '네모 정원', rows: ['##..', '....', '###.', '####'], par: 3 },
  { id: 's8', chapter: C2, title: '반짝 반짝', rows: ['.###', '#.##', '.###', '.#.#'], par: 4 },
  { id: 's9', chapter: C2, title: '높은 정원', rows: ['..##', '..##', '...#', '..##', '#.#.'], par: 5 },
  { id: 's10', chapter: C2, title: '여섯 번', rows: ['##.#', '###.', '#..#', '#...'], par: 6 },
  { id: 's11', chapter: C3, title: '큰 정원', rows: ['#....', '##..#', '#..##', '.##.#', '#..#.'], par: 4 },
  { id: 's12', chapter: C3, title: '돌 두 개', rows: ['#.#..', '#x.#.', '#..#.', '#..x.', '#.#..'], par: 5 },
  { id: 's13', chapter: C3, title: '반딧불 길', rows: ['.####', '...##', '...##', '..#..', '..#.#'], par: 6 },
  { id: 's14', chapter: C3, title: '돌 정원', rows: ['x.##x', '.#.##', '#.x#.', '#....', 'x.##x'], par: 7 },
  { id: 's15', chapter: C3, title: '마지막 밤', rows: ['..##.', '#.###', '..##.', '.....', '.#.#.'], par: 8 },
];

const game: LabGame<LightsStage> = {
  id: 'lights',
  title: '반딧불 정원 끄기',
  blurb: '등불을 눌러 정원을 모두 재워요.',
  color: '#3f5bb5',
  emoji: '🏮',
  order: 20,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro:
    '밤이 깊었어요. 등불을 모두 꺼서 반딧불을 재워 줘요.\n' +
    '등불을 누르면 그 등불과 위·아래·왼쪽·오른쪽 등불이 함께 바뀌어요.\n' +
    '켜진 건 꺼지고, 꺼진 건 다시 켜져요.\n' +
    '돌 🪨 은 바뀌지 않아요.\n' +
    '목표 횟수 안에 끄면 별 3개! 막히면 💡 힌트를 눌러요.',
};

export default game;
