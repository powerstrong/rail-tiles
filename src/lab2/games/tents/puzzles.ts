/**
 * The 30 fixed stages of 숲속 캠핑, 6 chapters of 5. Board letters are in model.ts
 * ('T' tree, 'A' answer tent, '.' grass, 'W' stream, 'M' mushroom, 'G' a friend's tent).
 * Chapter 1 is hand-made; chapters 2-6 come from
 * `npx vite-node scripts/lab2-tents-gen.ts <base> <spec>` (seeds in the comments).
 * model.test.ts checks each one: one answer only, solvable with no guessing, easy → hard.
 */
export interface TentsStageData {
  id: string;
  title: string;
  chapter: string;
  /** Rule tip shown in the status line until something more urgent (a mistake, a hint) comes up. */
  tip?: string;
  grid: readonly string[];
  /** Helper: cells with no tree beside them start as grass, and ✕ appears around each tent. */
  assist?: boolean;
  /** Teaching pulse: 'answer' makes the tent spots glow (stage 1), 'zero' makes the 0 numbers glow. */
  guide?: 'answer' | 'zero';
  /** Chapter look. */
  theme?: 'meadow' | 'stream' | 'mushroom' | 'night' | 'big';
  /** The animal friend that visits the finished camp. */
  animal?: string;
}

const C1 = '1장 · 캠핑 배우기';
const C2 = '2장 · 넓은 숲';
const C3 = '3장 · 시냇가';
const C4 = '4장 · 버섯 언덕';
const C5 = '5장 · 반딧불 밤';
const C6 = '6장 · 큰 캠핑장';

const ch2 = { chapter: C2, assist: true, theme: 'meadow', animal: '🦔' } as const;
const ch3 = { chapter: C3, assist: true, theme: 'stream', animal: '🐸' } as const;
const ch4 = { chapter: C4, assist: true, theme: 'mushroom', animal: '🐰' } as const;
const ch5 = { chapter: C5, assist: true, theme: 'night', animal: '🦉' } as const;
const ch6 = { chapter: C6, assist: true, theme: 'big', animal: '🦊' } as const;

export const PUZZLES: readonly TentsStageData[] = [
  { id: 'c1-1', chapter: C1, animal: '🐿️', title: '첫 텐트', guide: 'answer', tip: '반짝이는 칸을 눌러 텐트 ⛺', grid: ['.A.', '.T.', '...'] },
  { id: 'c1-2', chapter: C1, animal: '🐿️', title: '숫자 보기', guide: 'zero', tip: '숫자 = 그 줄의 텐트 수. 0 을 눌러 보세요!', grid: ['.A..', '.TTA', '....', '....'] },
  { id: 'c1-3', chapter: C1, animal: '🐿️', title: '붙지 마!', tip: '텐트끼리 붙으면 안 돼요. 대각선도!', grid: ['...A', '.ATT', '..TA', '....'] },
  { id: 'c1-4', chapter: C1, animal: '🐿️', title: '나무 없는 곳', tip: '나무 옆이 아닌 칸은 ✕. 쭉 끌면 한꺼번에!', grid: ['.....', '..A..', '..TTA', 'AT...', '...AT'] },
  { id: 'c1-5', chapter: C1, animal: '🐿️', title: '나무마다 하나', tip: '자리가 하나뿐인 나무부터 찾아요', grid: ['A..A.', 'T..T.', 'AT.A.', '...T.', '..AT.'] },

  // 6x6 seed 100001 / 101001 / 102001 / 103001, 7x7 seed 104003 (base 1): basic rules only.
  { id: 'c2-1', ...ch2, title: '도우미 등장', tip: '나무 없는 칸은 처음부터 풀밭, 텐트 옆엔 ✕ 가 저절로!', grid: ['TA....', '.T..A.', '.A..T.', '..T.TA', 'ATA...', '......'] },
  { id: 'c2-2', ...ch2, title: '소나무 길', grid: ['..A...', 'ATT...', '.TA...', 'A.....', 'T.T..T', 'ATA..A'] },
  { id: 'c2-3', ...ch2, title: '다람쥐 길', grid: ['A.....', 'T.TA.A', '.AT..T', '....AT', 'TA...T', '.....A'] },
  { id: 'c2-4', ...ch2, title: '도토리 숲', grid: ['AT..TA', '...AT.', '.....A', '..AT.T', 'AT...A', '..AT.T'] },
  { id: 'c2-5', ...ch2, title: '일곱 줄 숲', grid: ['T.TA...', 'A..TTA.', '...A.T.', '.....A.', 'A.....T', 'TTATA.A', '.......'] },

  // seeds 105027 / 106117 / 107004 / 108116 / 109128 (base 1): a stream, and counting a line.
  { id: 'c3-1', ...ch3, title: '줄 세기', tip: '숫자 2 인데 빈칸 셋이 나란히? 붙으면 안 되니까 양쪽 끝!', grid: ['WW.A.', 'W..TT', 'W.A.A', 'WWT.T', '.W..A'] },
  { id: 'c3-2', ...ch3, title: '징검다리', tip: '붙어 있는 두 빈칸엔 텐트가 하나만 들어가요!', grid: ['..WWA', 'ATW.T', '..WTA', '.AWT.', '.TWA.'] },
  { id: 'c3-3', ...ch3, title: '물소리', grid: ['.WA...', 'WWT...', 'W.TA.A', 'WAT..T', 'WT..A.', 'WA..T.'] },
  { id: 'c3-4', ...ch3, title: '개구리 연못', grid: ['.AW.T.', '.TW.A.', 'A.W...', 'T.WA.T', 'ATWT.A', '..WAT.'] },
  { id: 'c3-5', ...ch3, title: '시냇가 캠핑', grid: ['.A.TWA', '.T.AWT', 'A...W.', 'T.A.WW', 'A.T..W', 'T.AT.W'] },

  // seeds 110540 / 111419 / 113635 / 129128 / 140242 (base 1): mushrooms and friends' tents.
  { id: 'c4-1', ...ch4, title: '빨간 버섯', tip: '버섯 🍄 자리엔 텐트를 못 쳐요. 파란 텐트는 친구 거예요!', grid: ['...TMT', '.G.A.A', '.TM...', '...A..', 'T.TTT.', 'A.A.A.'] },
  { id: 'c4-2', ...ch4, title: '친구 텐트', grid: ['..A.TA', 'G.TM..', 'TM..AT', '..ATM.', '.T.TTA', '.A.A..'] },
  { id: 'c4-3', ...ch4, title: '버섯 마을', grid: ['.ATA...', 'TM.TTA.', 'A.A..TM', '..T..G.', 'A......', 'T.TA.AT', '..M....'] },
  { id: 'c4-4', ...ch4, title: '친구 둘', grid: ['.A....G', 'MTT.T.T', 'A.A.A.G', 'TM....T', '.AT....', 'TM...TA', 'A.TA...'] },
  { id: 'c4-5', ...ch4, title: '버섯 언덕', grid: ['ATAT.TA', '.MTMTM.', '..A.G..', '......T', '.TA.ATG', 'AT..M..', '.TA.TA.'] },

  // seeds 115106 / 116122 / 117381 / 118091 / 119169 (base 1): night, bigger boards.
  { id: 'c5-1', ...ch5, title: '해 질 녘', tip: '밤이 됐어요. 숫자를 차근차근 세어 봐요', grid: ['TA.A..T', '...T..A', '..A...T', 'ATT.ATA', '.......', '..A....', 'ATT..AT'] },
  { id: 'c5-2', ...ch5, title: '반딧불', grid: ['.T.ATAT', '.A.....', 'T...TA.', 'A.AT...', '.....A.', 'T...TTT', 'A.ATA.A'] },
  { id: 'c5-3', ...ch5, title: '부엉이 나무', grid: ['....ATA.', 'T..TT...', 'A..A.ATA', '..T....T', '..ATA...', '......TA', '...A.AT.', 'AT.T....'] },
  { id: 'c5-4', ...ch5, title: '별 보는 밤', grid: ['T.TA..TA', 'A.......', '..AT..T.', 'AT....A.', 'T.TA....', 'A..T.TTA', '.T.A.A..', '.A....TA'] },
  { id: 'c5-5', ...ch5, title: '은하수', grid: ['AT..ATA.', 'T.ATT...', 'A.TTA...', '..A.T.TA', 'T...A...', 'A..T.TA.', 'T..A....', 'A....AT.'] },

  // seeds 142080 / 231554 / 173221 (base 1), 228774 (base 2), 230490 (base 2): everything together.
  { id: 'c6-1', ...ch6, title: '모두 모여', tip: '시냇물, 버섯, 친구 텐트가 모두 나와요!', grid: ['.TAWA.T.', 'TMWWT.A.', 'A.WA....', 'TWWT..MA', 'AWA..GTT', 'TWT.....', 'AW...TA.', '.WAT....'] },
  { id: 'c6-2', ...ch6, title: '강 건너', grid: ['AT.AT.W.', '....TAWT', '...AT.WG', 'A.....WW', 'T.TMT.WW', 'A.A.A.W.', 'TM..MTWW', '.ATATA.W'] },
  { id: 'c6-3', ...ch6, title: '버섯 숲', grid: ['...T..A.', '.A.A.MT.', '.T.....A', '.A..A..T', '.TMTTT.A', '.A.A.A.T', '.TTMT..M', '..A.A.TG'] },
  { id: 'c6-4', ...ch6, title: '큰 숲', grid: ['.TG.....', '.T.TA..A', '.A.....T', 'T..ATA..', 'A..TMMT.', '..AM..A.', 'T.T..T.T', 'A..ATA.A'] },
  { id: 'c6-5', ...ch6, animal: '🐻', title: '큰 캠핑장', grid: ['ATA.TA..', 'TM..T...', '.TA.G..A', '....M..T', '.A..TA.A', '.T.AT..T', 'A...TA..', 'T.TA..TA'] },
];
