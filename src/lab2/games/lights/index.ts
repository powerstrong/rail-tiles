import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * How a stage teaches (checked in model.test.ts, built by scripts/lab2-lights-gen.ts):
 *  - gentle: "tap what turns off the most" always works; hints are free;
 *  - sleepy: the way out taps a sleeping lantern, but the lit count never has to rise;
 *  - chase: going down row by row, tapping under each lit lantern, is a shortest way (hints follow it).
 */
export type LightsKind = 'gentle' | 'sleepy' | 'chase';

/** One garden: rows of '#' (lantern on), '.' (off), 'x' (mossy rock). `par` = fewest taps (checked in vitest). */
export interface LightsStage extends LabStage {
  rows: readonly string[];
  par: number;
  kind: LightsKind;
  /** A short first-step tip shown in the status line until the first tap. */
  tip?: string;
}

const C1 = '1. 등불 끄는 법';
const C2 = '2. 잠든 등불도 톡';
const C3 = '3. 줄줄이 내려가기';

// Boards are built by scripts/lab2-lights-gen.ts and kept fixed here.
const stages: LightsStage[] = [
  { id: 's1', chapter: C1, kind: 'gentle', title: '한 번 톡', rows: ['###'], par: 1, tip: '가운데 등불을 눌러 봐요' },
  { id: 's2', chapter: C1, kind: 'gentle', title: '십자 모양', rows: ['.#.', '###', '.#.'], par: 1, tip: '누르면 위·아래·옆이 함께 바뀌어요' },
  { id: 's3', chapter: C1, kind: 'gentle', title: '구석은 셋', rows: ['##.', '#..', '...'], par: 1, tip: '구석을 누르면 세 개만 바뀌어요' },
  { id: 's4', chapter: C1, kind: 'gentle', title: '두 무리', rows: ['....', '.#.#', '##.#'], par: 2, tip: '등불 무리가 두 군데예요' },
  { id: 's5', chapter: C1, kind: 'gentle', title: '세 번 톡', rows: ['#..#', '.#.#', '.#.#'], par: 3, tip: '한 번에 가장 많이 꺼지는 곳을 찾아요' },
  { id: 's6', chapter: C2, kind: 'sleepy', title: '잠든 등불', rows: ['##.', '..#', '##.'], par: 2, tip: '가운데 줄 잠든 등불을 눌러 봐요' },
  { id: 's7', chapter: C2, kind: 'sleepy', title: '깨우고 끄기', rows: ['.#.#', '.#.#', '..#.'], par: 2, tip: '잠든 등불 두 개면 끝나요' },
  { id: 's8', chapter: C2, kind: 'sleepy', title: '긴 정원', rows: ['###.', '#...', '..#.'], par: 3 },
  { id: 's9', chapter: C2, kind: 'sleepy', title: '네모 정원', rows: ['....', '#.##', '#...', '#.##'], par: 3 },
  { id: 's10', chapter: C2, kind: 'sleepy', title: '네 번 톡', rows: ['###.', '....', '#...', '##.#'], par: 4 },
  { id: 's11', chapter: C3, kind: 'chase', title: '줄줄이', rows: ['..#.', '.##.', '..##', '.##.'], par: 3, tip: '윗줄 켜진 등불 바로 아래를 눌러요' },
  { id: 's12', chapter: C3, kind: 'chase', title: '큰 정원', rows: ['....#', '#..#.', '.#.#.', '.#..#', '#....'], par: 4, tip: '맨 윗줄부터 한 줄씩 내려가요' },
  { id: 's13', chapter: C3, kind: 'chase', title: '돌 두 개', rows: ['.#...', '#.#..', '...#.', '##..#', 'x.##x'], par: 5 },
  { id: 's14', chapter: C3, kind: 'chase', title: '돌 정원', rows: ['.#...', '.##..', '##x.#', '..#.#', 'x..#x'], par: 6 },
  { id: 's15', chapter: C3, kind: 'chase', title: '마지막 밤', rows: ['#....', '#...#', '.#..#', '..##.', '.####'], par: 7 },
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
    '목표 횟수 안에 끄면 별 3개!\n' +
    '막히면 💡 힌트! 2장부터는 힌트를 한 번까지 써도 별 3개! 두 번째 힌트부터는 별이 2개까지예요.',
};

export default game;
