import { lazy } from 'react';
import type { LabGame, LabStage } from '../../types';

/**
 * 꼬마 주차장: slide the cars out of the way and drive the red car out of the exit.
 * Rows: '.' empty, 'R' red car, 'x' cone, other letters = cars (2 long) or trucks (3 long).
 * `par` is the fewest slides (checked by the BFS solver in model.test.ts).
 */
export interface ParkingStage extends LabStage {
  rows: readonly string[];
  par: number;
  /** A short tip shown in the status line until the first touch (rules are taught where they matter). */
  tip?: string;
  /** Show the sliding-finger demo until the first touch. */
  demo?: boolean;
}

const C1 = '주차장 배우기';
const C2 = '작은 주차장';
const C3 = '고깔 조심';
const C4 = '버스가 왔어요';
const C5 = '꽉 찬 주차장';
const C6 = '마지막 탈출';

/*
 * Chapter 1 is hand-made. Chapters 2-5 and stage 6-4 come from scripts/lab2-parking-gen.ts
 * (5x5 lots, then cones that are really in the way, then a 4-long bus, then full lots);
 * the other chapter 6 lots are the first release's hardest ones. Before chapter 6 the red car
 * never has to go back and forth more than twice.
 */
const stages: ParkingStage[] = [
  { id: 'c1-1', chapter: C1, title: '혼자 나가기', par: 1, demo: true, tip: '빨간 차를 출구까지 쭉!', rows: ['....', 'RR..', '....'] },
  { id: 'c1-2', chapter: C1, title: '비켜 줄래?', par: 2, tip: '길게 밀어도 한 번이에요', rows: ['.....', 'RR.A.', '...A.', '.....'] },
  { id: 'c1-3', chapter: C1, title: '두 대 비키기', par: 3, tip: '목표 횟수 안이면 별 3개!', rows: ['..A..', 'RRAB.', '...B.', '.....'] },
  { id: 'c1-4', chapter: C1, title: '차례차례', par: 3, rows: ['.....', 'RR.A.', '...A.', '..CC.'] },
  { id: 'c1-5', chapter: C1, title: '트럭이 왔어요', par: 3, tip: '트럭은 세 칸이에요', rows: ['...A..', '...A..', 'RR.B..', '...B..', '..CCC.', '......'] },

  { id: 's2-1', chapter: C2, title: '골목 주차장', par: 4, tip: '누가 먼저 비킬까요?', rows: ['.....', '....D', 'RRBCD', '..BC.', '.AAA.'] },
  { id: 's2-2', chapter: C2, title: '놀이터 앞', par: 4, rows: ['...BB', '..DA.', 'RRDA.', '.....', '..CC.'] },
  { id: 's2-3', chapter: C2, title: '빵집 앞', par: 5, rows: ['.....', '.DDEB', 'RRAEB', '..A..', '.CC..'] },
  { id: 's2-4', chapter: C2, title: '도서관 앞', par: 5, rows: ['..AA.', '..C.E', 'RRCBE', '.DDB.', '.....'] },
  { id: 's2-5', chapter: C2, title: '수영장 앞', par: 6, rows: ['.AAA.', '..E..', 'RREB.', 'FCCB.', 'F.DD.'] },

  { id: 's3-1', chapter: C3, title: '고깔이 나타났어요', par: 5, tip: '고깔은 안 움직여요', rows: ['..C.DD', '..CA..', '.RRA.B', '...AxB', 'x....x', 'EE.FF.'] },
  { id: 's3-2', chapter: C3, title: '공사 중', par: 6, rows: ['....DD', '..C..B', 'RRCA.B', '...Ax.', 'x..A.x', 'EEFF..'] },
  { id: 's3-3', chapter: C3, title: '고깔 세 개', par: 6, rows: ['...GG.', 'E...Fx', 'ERR.FD', '.....D', 'A.BBCC', 'A.x.x.'] },
  { id: 's3-4', chapter: C3, title: '꼬불꼬불', par: 7, rows: ['......', '.x.FFA', 'RR.CHA', '..DCHA', 'EED.GG', '..BB..'] },
  { id: 's3-5', chapter: C3, title: '조심조심', par: 7, rows: ['CC..FF', '..EEBB', '..RRAH', '....AH', 'D...Ax', 'D...GG'] },

  { id: 's4-1', chapter: C4, title: '노란 버스', par: 7, tip: '버스는 네 칸이에요', rows: ['..FFHH', '..CCDD', '.RR.GE', '.BBBGE', 'AAAA.x', '......'] },
  { id: 's4-2', chapter: C4, title: '소풍 가는 날', par: 7, rows: ['.AAAAx', '....ED', 'RR.FED', '...FGG', '....C.', '..BBC.'] },
  { id: 's4-3', chapter: C4, title: '버스 정류장', par: 8, rows: ['...EE.', '..AAAA', 'RRFBC.', 'HHFBCx', '.DDII.', 'GG....'] },
  { id: 's4-4', chapter: C4, title: '학교 앞', par: 8, rows: ['..IIDD', '...FGG', '.RRFEB', '....EB', '..HHCB', 'AAAAC.'] },
  { id: 's4-5', chapter: C4, title: '버스 차고', par: 9, rows: ['..AAAA', '..CE..', 'RRCE.I', 'BDDGGI', 'B....F', 'HH...F'] },

  { id: 's5-1', chapter: C5, title: '아침 주차장', par: 8, rows: ['.x.HH.', '..GGA.', 'RR.DA.', '.C.DA.', '.CFB..', '..FBEE'] },
  { id: 's5-2', chapter: C5, title: '시장 가는 길', par: 9, rows: ['...BD.', '..GBDC', 'RRGBEC', 'IAAAE.', 'I...HH', 'FF....'] },
  { id: 's5-3', chapter: C5, title: '비 오는 날', par: 9, rows: ['.H..FF', '.HB.II', 'RRB.GJ', 'CCB.GJ', '.EE..D', '..AAAD'] },
  { id: 's5-4', chapter: C5, title: '놀이공원', par: 10, rows: ['GGIDBB', 'AHIDE.', 'AHRRE.', 'A.CCF.', '....F.', '......'] },
  { id: 'c3-1', chapter: C5, title: '퇴근길', par: 10, rows: ['IAHHKK', 'IADDEE', '.A.RRF', 'BBBCJF', '...CJG', '.....G'] },

  { id: 'c3-2', chapter: C6, title: '꽉 막혔어요', par: 12, rows: ['CCKK.A', 'EE...A', 'LF.RRA', 'LF..JJ', 'IBBBGG', 'I.HHDD'] },
  { id: 'c3-3', chapter: C6, title: '고깔 미로', par: 13, rows: ['.HEECD', '.H.GCD', '.RRGB.', '..xAB.', '..FA..', '..FAx.'] },
  { id: 'c3-4', chapter: C6, title: '트럭 행렬', par: 14, rows: ['.KFFHH', '.KEEII', 'RRL..A', 'BGL..A', 'BGJJDA', 'BCCCD.'] },
  { id: 's6-4', chapter: C6, title: '한밤 주차장', par: 15, rows: ['.AAAJJ', 'E.DDH.', 'ERR.HI', '.BBB.I', '..FGGC', '..F..C'] },
  { id: 'c3-5', chapter: C6, title: '마지막 탈출', par: 16, rows: ['HE.AAA', 'HEFFGG', 'RRJ...', 'L.J...', 'LBBBKI', 'CCDDKI'] },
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
  intro: '빨간 차를 오른쪽 출구(▶)로 내보내요!\n차를 손가락으로 밀어요. 길게 밀어도 한 번이에요.',
};

export default game;
