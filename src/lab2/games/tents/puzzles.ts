/**
 * The 15 fixed stages of 숲속 캠핑. Rows of 'T' (tree), 'A' (tent in the answer), '.' (grass).
 * Stage 1 is hand-made; the rest come from `npx vite-node scripts/lab2-tents-gen.ts 1`.
 * model.test.ts checks each one: one answer only, solvable with no guessing, easy → hard.
 */
export interface TentsStageData {
  id: string;
  title: string;
  chapter: string;
  /** Rule tip shown in the status line (chapter 1 teaches one rule per stage). */
  tip?: string;
  grid: readonly string[];
}

const C1 = '1장 · 캠핑 배우기';
const C2 = '2장 · 넓은 숲';
const C3 = '3장 · 깊은 숲';

export const PUZZLES: readonly TentsStageData[] = [
  { id: 'c1-1', chapter: C1, title: '첫 텐트', tip: '나무 옆 칸을 두 번 눌러 텐트 ⛺', grid: ['.A.', '.T.', '...'] },
  { id: 'c1-2', chapter: C1, title: '숫자 보기', tip: '숫자 = 그 줄의 텐트 수. 0이면 ✕!', grid: ['.A..', '.TTA', '....', '....'] },
  { id: 'c1-3', chapter: C1, title: '붙지 마!', tip: '텐트끼리 붙으면 안 돼요. 대각선도!', grid: ['...A', '.ATT', '..TA', '....'] },
  { id: 'c1-4', chapter: C1, title: '나무 없는 곳', tip: '나무 옆이 아닌 칸은 ✕ 해요', grid: ['.....', '..A..', '..TTA', 'AT...', '...AT'] },
  { id: 'c1-5', chapter: C1, title: '나무마다 하나', tip: '자리가 하나뿐인 나무부터 찾아요', grid: ['A..A.', 'T..T.', 'AT.A.', '...T.', '..AT.'] },

  { id: 'c2-1', chapter: C2, title: '여섯 줄 숲', grid: ['ATTA..', 'T.....', 'A...T.', '....A.', 'A.....', 'T.AT..'] },
  { id: 'c2-2', chapter: C2, title: '시냇가', grid: ['TA.A..', '...TTA', '..A...', 'ATT.T.', '....A.', 'AT....'] },
  { id: 'c2-3', chapter: C2, title: '버섯 언덕', grid: ['TA..TA', '..TA..', '......', '.TATA.', 'ATT...', '..A.AT'] },
  { id: 'c2-4', chapter: C2, title: '일곱 줄 숲', grid: ['.A.A...', '.T.TTA.', '.......', '.AT.AT.', '......A', 'A.T...T', 'T.A.AT.'] },
  { id: 'c2-5', chapter: C2, title: '다람쥐 길', grid: ['....TA.', '.ATA..T', '...T..A', 'ATA....', 'TT.TA..', '.A...T.', '..TA.A.'] },

  { id: 'c3-1', chapter: C3, title: '반딧불 숲', grid: ['..T.TA.', 'A.A....', 'T...A.T', 'ATA.T.A', 'TT..AT.', '.A...TA', '...AT..'] },
  { id: 'c3-2', chapter: C3, title: '여덟 줄 숲', grid: ['...A.ATA', 'TA.T...T', '...TA.TA', 'ATA.T...', '..T.A.T.', '.A....A.', '.T.A....', 'TA.T..TA'] },
  { id: 'c3-3', chapter: C3, title: '부엉이 나무', grid: ['......A.', 'T..A..T.', 'A..T..TA', '..ATT...', '.T..ATA.', '.A......', '.......T', 'ATAT.ATA'] },
  { id: 'c3-4', chapter: C3, title: '별 보는 밤', grid: ['..AT..A.', '......T.', 'A.ATA.TA', 'T.T.....', 'AT....TA', '...A.AT.', '...T..TA', 'AT..AT..'] },
  { id: 'c3-5', chapter: C3, title: '큰 캠핑장', grid: ['.ATA....', 'TT..T.A.', 'ATA.A.TT', 'T..T...A', 'A..A.A.T', '.....T.A', 'A....A.T', 'T.TA.T.A'] },
];
