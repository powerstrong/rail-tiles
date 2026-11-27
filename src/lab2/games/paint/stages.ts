import type { LabStage } from '../../types';

/**
 * One stage: bottles as strings (bottom first; letters are colours, see COLOUR_LETTERS in model.ts;
 * '' is an empty bottle), the bottle size and the fewest pours (par, checked by model.test.ts).
 * Chapters 2-3 come from scripts/lab2-paint-gen.ts (seeded, so they never change by themselves).
 */
export interface PaintStage extends LabStage {
  cap: number;
  bottles: readonly string[];
  par: number;
  /** One short tip shown in the status line before the first pour (chapter 1 lessons). */
  tip?: string;
}

const C1 = '물감 붓기 배우기';
const C2 = '알록달록';
const C3 = '물감 장인';

export const stages: PaintStage[] = [
  { id: 's1', chapter: C1, title: '같은 색끼리', cap: 2, par: 2, bottles: ['RB', 'B', 'R'], tip: '파랑 병을 누르고, 파랑 위에 부어 봐요' },
  { id: 's2', chapter: C1, title: '빈 병 쓰기', cap: 2, par: 3, bottles: ['BR', 'RB', ''], tip: '빈 병에는 아무 색이나 부을 수 있어요' },
  { id: 's3', chapter: C1, title: '두 가지 색', cap: 3, par: 5, bottles: ['RBR', 'BRB', ''], tip: '같은 색이 붙어 있으면 한 번에 부어져요' },
  { id: 's4', chapter: C1, title: '세 가지 색', cap: 3, par: 6, bottles: ['BYB', 'BYR', 'YRR', ''] },
  { id: 's5', chapter: C1, title: '큰 병', cap: 4, par: 8, bottles: ['BBYR', 'RYBY', 'YRRB', '', ''] },
  { id: 's6', chapter: C2, title: '네 가지 색', cap: 4, par: 9, bottles: ['BYGY', 'YRRR', 'GGYB', 'BBGR', '', ''] },
  { id: 's7', chapter: C2, title: '차근차근', cap: 4, par: 10, bottles: ['YBGG', 'GYYG', 'BBRY', 'RBRR', '', ''] },
  { id: 's8', chapter: C2, title: '다섯 가지 색', cap: 4, par: 10, bottles: ['YPPG', 'YBBP', 'RBYY', 'PGGB', 'GRRR', '', ''] },
  { id: 's9', chapter: C2, title: '보라 찾기', cap: 4, par: 12, bottles: ['PRRB', 'GBBY', 'GYGP', 'RRYY', 'PPGB', '', ''] },
  { id: 's10', chapter: C2, title: '꼼꼼하게', cap: 4, par: 12, bottles: ['GYBY', 'BYYG', 'BPRB', 'RRRG', 'GPPP', '', ''] },
  { id: 's11', chapter: C3, title: '여섯 가지 색', cap: 4, par: 14, bottles: ['PYGY', 'POOO', 'OYRR', 'BBPG', 'GYRR', 'BBPG', '', ''] },
  { id: 's12', chapter: C3, title: '빈 병 하나뿐', cap: 4, par: 15, bottles: ['PYRY', 'GRBG', 'YYBG', 'BRGR', 'PPBP', ''] },
  { id: 's13', chapter: C3, title: '생각하고 붓기', cap: 4, par: 16, bottles: ['BBRY', 'RPPY', 'RRPB', 'GOBY', 'GOYO', 'POGG', '', ''] },
  { id: 's14', chapter: C3, title: '일곱 가지 색', cap: 4, par: 19, bottles: ['GGKY', 'PYBG', 'KROB', 'ORYO', 'GPPP', 'KKBB', 'RYOR', '', ''] },
  { id: 's15', chapter: C3, title: '물감 장인', cap: 4, par: 21, bottles: ['BPGK', 'YOYP', 'PKRK', 'GGOO', 'GYPY', 'RROB', 'RBKB', '', ''] },
];
