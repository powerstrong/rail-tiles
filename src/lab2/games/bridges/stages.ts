import type { LabStage } from '../../types';

/**
 * 섬 다리 놓기 stages. A digit is an island wanting that many bridges, '.' is sea.
 * Chapter 1 is hand-made (one idea per stage); the rest come from
 * scripts/lab2-bridges-gen.ts (fixed seeds). model.test.ts checks that every stage has
 * exactly one answer and is solved by the logic rules alone.
 */
export interface BridgesStage extends LabStage {
  rows: readonly string[];
  /** A short first tip shown in the status line until the first move (chapter 1). */
  tip?: string;
}

const C1 = '1장 다리 배우기';
const C2 = '2장 섬마을';
const C3 = '3장 큰 바다';

export const STAGES: BridgesStage[] = [
  { id: '1-1', chapter: C1, title: '첫 다리', rows: ['1..1'], tip: '섬에서 옆 섬으로 쭉 끌어 보세요' },
  { id: '1-2', chapter: C1, title: '두 줄 다리', rows: ['2..2'], tip: '숫자 2는 다리 두 개! 다리를 한 번 더 눌러요' },
  { id: '1-3', chapter: C1, title: '모퉁이 섬', rows: ['2.1', '...', '1..'], tip: '숫자만큼 다리를 이어요' },
  { id: '1-4', chapter: C1, title: '모두 이어요', rows: ['2.2', '...', '1.1'], tip: '모든 섬이 하나로 이어져야 해요' },
  { id: '1-5', chapter: C1, title: '다섯 섬', rows: ['....2', '.....', '2...3', '.....', '3..2.'], tip: '다리는 서로 엇갈릴 수 없어요' },
  { id: '2-1', chapter: C2, title: '여섯 섬', rows: ['..2..', '.....', '..5.1', '.....', '.....', '1.5.2'] },
  { id: '2-2', chapter: C2, title: '꼬불꼬불', rows: ['3..1.', '.....', '.....', '4...2', '.....', '.....', '3.2.1'] },
  { id: '2-3', chapter: C2, title: '넓은 바다', rows: ['3.4..2', '......', '..2.2.', '......', '3.5.2.', '......', '..1...'] },
  { id: '2-4', chapter: C2, title: '징검다리', rows: ['.1...2', '......', '4.3..4', '......', '..1..4', '......', '..1..2', '2.....'] },
  { id: '2-5', chapter: C2, title: '섬 열한 개', rows: ['1.....', '..3..2', '2..1..', '......', '.....2', '4.4...', '...2.2', '1.....'] },
  { id: '3-1', chapter: C3, title: '등대 섬', rows: ['......2', '2..4.2.', '.......', '...5..5', '2......', '...4.2.', '.......', '3..4..3'] },
  { id: '3-2', chapter: C3, title: '갈매기 섬', rows: ['2...1..', '.......', '5..3..3', '.......', '3..2..3', '.......', '...5..4', '1......', '...1..1'] },
  { id: '3-3', chapter: C3, title: '보물 섬', rows: ['4.6.4.2', '.......', '....3..', '5.3...2', '.......', '.......', '2.4.5.3', '.......', '..2.3.4'] },
  { id: '3-4', chapter: C3, title: '고래 바다', rows: ['2..1...', '.1..2.3', '3..2.1.', '.2....5', '.......', '3..1...', '.......', '.1.5..4', '.......', '4..4...'] },
  { id: '3-5', chapter: C3, title: '섬나라 완성', rows: ['3..2..2', '.......', '..2.5.3', '5..2...', '....5.5', '...3...', '3...2.5', '...4...', '3.2...2', '...2...'] },
];
