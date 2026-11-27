import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * 꼬마 주차장: slide the cars out of the way and drive the red car out of the exit.
 * Rows: '.' empty, 'R' red car, 'x' cone, other letters = cars (2 long) or trucks (3 long).
 * `par` is the fewest slides (checked by the BFS solver in model.test.ts).
 * Chapter 1 is hand-made; chapters 2-3 come from scripts/lab2-parking-gen.ts.
 */
export interface ParkingStage extends LabStage {
  rows: readonly string[];
  par: number;
}

const C1 = '주차장 배우기';
const C2 = '조금 복잡해요';
const C3 = '꽉 찬 주차장';

const stages: ParkingStage[] = [
  { id: 'c1-1', chapter: C1, title: '혼자 나가기', par: 1, rows: ['....', 'RR..', '....'] },
  { id: 'c1-2', chapter: C1, title: '비켜 줄래?', par: 2, rows: ['.....', 'RR.A.', '...A.', '.....'] },
  { id: 'c1-3', chapter: C1, title: '두 대 비키기', par: 3, rows: ['..A..', 'RRAB.', '...B.', '.....'] },
  { id: 'c1-4', chapter: C1, title: '차례차례', par: 3, rows: ['.....', 'RR.A.', '...A.', '..CC.'] },
  { id: 'c1-5', chapter: C1, title: '트럭이 왔어요', par: 3, rows: ['...A..', '...A..', 'RR.B..', '...B..', '..CCC.', '......'] },
  { id: 'c2-1', chapter: C2, title: '아침 주차장', par: 4, rows: ['......', '......', 'RRA.BD', '..A.BD', '.CA...', '.C....'] },
  { id: 'c2-2', chapter: C2, title: '점심시간', par: 5, rows: ['......', '......', 'RRDAB.', '..DAB.', '...A..', '...CC.'] },
  { id: 'c2-3', chapter: C2, title: '출구 바로 앞', par: 6, rows: ['.....A', '.....A', '...RRA', '..EEDD', '....BB', '....CC'] },
  { id: 'c2-4', chapter: C2, title: '장보는 날', par: 7, rows: ['FF.CC.', '..BED.', 'RRBED.', '.AAGG.', '......', '......'] },
  { id: 'c2-5', chapter: C2, title: '주말 나들이', par: 8, rows: ['.BB.A.', '....A.', '.FRRAD', '.F...D', '..E.CC', '..E...'] },
  { id: 'c3-1', chapter: C3, title: '퇴근길', par: 10, rows: ['IAHHKK', 'IADDEE', '.A.RRF', 'BBBCJF', '...CJG', '.....G'] },
  { id: 'c3-2', chapter: C3, title: '꽉 막혔어요', par: 12, rows: ['CCKK.A', 'EE...A', 'LF.RRA', 'LF..JJ', 'IBBBGG', 'I.HHDD'] },
  { id: 'c3-3', chapter: C3, title: '고깔 조심', par: 13, rows: ['.HEECD', '.H.GCD', '.RRGB.', '..xAB.', '..FA..', '..FAx.'] },
  { id: 'c3-4', chapter: C3, title: '트럭 행렬', par: 14, rows: ['.KFFHH', '.KEEII', 'RRL..A', 'BGL..A', 'BGJJDA', 'BCCCD.'] },
  { id: 'c3-5', chapter: C3, title: '마지막 탈출', par: 16, rows: ['HE.AAA', 'HEFFGG', 'RRJ...', 'L.J...', 'LBBBKI', 'CCDDKI'] },
];

const game: LabGame<ParkingStage> = {
  id: 'parking',
  title: '꼬마 주차장',
  blurb: '차를 밀어 길을 비키고 빨간 차를 내보내요.',
  color: '#e5484d',
  emoji: '🚗',
  order: 30,
  stages,
  Screen: lazy(() => import('./Screen')),
  intro: '빨간 차를 오른쪽 출구(▶)로 내보내요!\n차를 손가락으로 밀어요. 차는 앞뒤로만 가요.\n길을 막은 차는 먼저 비켜 주세요.\n목표 횟수 안에 나가면 별 3개!\n💡 힌트를 누르면 반짝이는 차를 눌러 한 번 움직여요.',
};

export default game;
