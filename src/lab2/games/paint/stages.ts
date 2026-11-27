import type { LabStage } from '../../types';

/**
 * One stage: bottles as strings (bottom first; letters are colours, see COLOUR_LETTERS in model.ts;
 * '' is an empty bottle), the bottle size and the fewest pours (par, checked by model.test.ts).
 * Stages 4-30 come from scripts/lab2-paint-gen.ts (seeded, so they never change by themselves).
 */
export interface PaintStage extends LabStage {
  cap: number;
  bottles: readonly string[];
  par: number;
  /** One short tip shown in the status line before the first pour (chapter 1 lessons). */
  tip?: string;
  /** Said once the first bottle is picked up (chapter 1 lessons). */
  tip2?: string;
  /** Name tags, one letter per bottle ('.' = none): that bottle takes only that colour. */
  tags?: string;
  /** Layers under the top colour start hidden as '?' until uncovered. */
  hidden?: boolean;
}

const C1 = '물감 붓기 배우기';
const C2 = '알록달록';
const C3 = '숨은 물감';
const C4 = '이름표 병';
const C5 = '빈 병 하나';
const C6 = '물감 장인';

export const stages: PaintStage[] = [
  { id: 's1', chapter: C1, title: '같은 색끼리', cap: 2, par: 2, bottles: ['RB', 'B', 'R'], tip: '1번 병을 누르고, 2번 병에 부어 봐요', tip2: '이제 2번 병을 눌러요' },
  { id: 's2', chapter: C1, title: '빈 병 쓰기', cap: 2, par: 3, bottles: ['BR', 'RB', ''], tip: '빈 병에는 아무 색이나 부을 수 있어요' },
  { id: 's3', chapter: C1, title: '두 가지 색', cap: 3, par: 5, bottles: ['RBR', 'BRB', ''], tip: '같은 색이 붙어 있으면 한 번에 부어져요' },
  { id: 's4', chapter: C1, title: '세 가지 색', cap: 3, par: 5, bottles: ['RBB', 'RYY', 'BYR', '', ''], tip: '빈 병이 두 개! 하나는 남겨 두면 편해요' },
  { id: 's5', chapter: C1, title: '큰 병', cap: 4, par: 8, bottles: ['YBRY', 'RRYR', 'BYBB', '', ''] },
  { id: 's6', chapter: C2, title: '네 가지 색', cap: 4, par: 9, bottles: ['BGBR', 'YYYB', 'YGRR', 'GGBR', '', ''] },
  { id: 's7', chapter: C2, title: '차근차근', cap: 4, par: 9, bottles: ['GRYY', 'RGGG', 'BRYR', 'BBYB', '', ''] },
  { id: 's8', chapter: C2, title: '다섯 가지 색', cap: 4, par: 11, bottles: ['BRGY', 'RBBP', 'RPPP', 'YYGB', 'GGYR', '', ''] },
  { id: 's9', chapter: C2, title: '보라 찾기', cap: 4, par: 12, bottles: ['BYRY', 'BPRR', 'GGRG', 'GPPP', 'BBYY', '', ''] },
  { id: 's10', chapter: C2, title: '꼼꼼하게', cap: 4, par: 13, bottles: ['RGPR', 'PGRR', 'GGYB', 'YPBB', 'YYPB', '', ''] },
  { id: 's11', chapter: C3, title: '물음표 병', cap: 3, par: 8, bottles: ['RGY', 'BYG', 'BBG', 'RRY', '', ''], hidden: true, tip: '❓ 위의 물감을 부으면 아래 색이 보여요' },
  { id: 's12', chapter: C3, title: '살짝 엿보기', cap: 4, par: 8, bottles: ['GRGG', 'GBBR', 'RRYB', 'YYYB', '', ''], hidden: true },
  { id: 's13', chapter: C3, title: '숨바꼭질', cap: 4, par: 11, bottles: ['PBGB', 'BPYY', 'YYRP', 'RRBR', 'PGGG', '', ''], hidden: true },
  { id: 's14', chapter: C3, title: '보물찾기', cap: 4, par: 12, bottles: ['PPBY', 'GBBY', 'GGRY', 'BPGP', 'RRYR', '', ''], hidden: true },
  { id: 's15', chapter: C3, title: '여섯 가지 비밀', cap: 4, par: 14, bottles: ['OOBP', 'YOOR', 'GYYP', 'GRRP', 'PGYR', 'BBBG', '', ''], hidden: true },
  { id: 's16', chapter: C4, title: '이름표 붙은 병', cap: 3, par: 7, bottles: ['RRB', 'BYY', 'GRG', 'GYB', '', ''], tags: '.....B', tip: '이름표 병에는 그 색만 들어가요' },
  { id: 's17', chapter: C4, title: '파랑 전용', cap: 4, par: 10, bottles: ['RYRB', 'RGGG', 'YYRB', 'BBYG', '', ''], tags: '.....B' },
  { id: 's18', chapter: C4, title: '노랑 전용', cap: 4, par: 11, bottles: ['YPPG', 'YYRR', 'BBBP', 'GRRP', 'GGBY', '', ''], tags: '......Y' },
  { id: 's19', chapter: C4, title: '이름표 두 개', cap: 4, par: 12, bottles: ['GRGP', 'YRRR', 'GBPP', 'YGBB', 'BPYY', '', '', ''], tags: '......BP' },
  { id: 's20', chapter: C4, title: '이름표 정리왕', cap: 4, par: 15, bottles: ['PPPR', 'RGYR', 'RYBY', 'BOBB', 'OOGG', 'GOYP', '', '', ''], tags: '.......RY' },
  { id: 's21', chapter: C5, title: '빈 병은 소중해', cap: 3, par: 8, bottles: ['BRB', 'RYY', 'GBG', 'YGR', ''], tip: '빈 병이 하나뿐! 아껴 써요' },
  { id: 's22', chapter: C5, title: '한 칸의 여유', cap: 4, par: 10, bottles: ['YBBR', 'RYRY', 'BYRG', 'GGGB', ''], tip: '막히면 ↶ 되돌리기로 돌아가요' },
  { id: 's23', chapter: C5, title: '생각하고 붓기', cap: 4, par: 13, bottles: ['RRBG', 'BBGR', 'PYYP', 'PPYG', 'GYRB', ''] },
  { id: 's24', chapter: C5, title: '빈 병 하나뿐', cap: 4, par: 13, bottles: ['RPGY', 'PYYR', 'BBRG', 'GBRY', 'BGPP', ''] },
  { id: 's25', chapter: C5, title: '꽉 찬 선반', cap: 4, par: 16, bottles: ['PRPB', 'YYYR', 'GGOB', 'ROPO', 'PORY', 'GBBG', ''] },
  { id: 's26', chapter: C6, title: '여섯 가지 색', cap: 4, par: 16, bottles: ['OOBP', 'YYYR', 'PRPR', 'YOBP', 'OBRG', 'BGGG', '', ''], hidden: true },
  { id: 's27', chapter: C6, title: '파랑 이름표', cap: 4, par: 17, bottles: ['YPOO', 'PGYP', 'BRRY', 'RBBG', 'OGPY', 'BOGR', '', ''], tags: '.......B' },
  { id: 's28', chapter: C6, title: '일곱 가지 색', cap: 4, par: 18, bottles: ['YYYB', 'PPOR', 'RKOO', 'GGBP', 'KGRP', 'KROK', 'GBYB', '', ''] },
  { id: 's29', chapter: C6, title: '숨은 이름표', cap: 4, par: 19, bottles: ['ORRB', 'YOPG', 'GPBG', 'YYOR', 'PBGP', 'OBYR', '', '', ''], tags: '.......BO', hidden: true },
  { id: 's30', chapter: C6, title: '물감 장인', cap: 4, par: 21, bottles: ['RRKP', 'PRYY', 'GKRK', 'GKOY', 'OPBB', 'OGBY', 'OGPB', '', ''] },
];
