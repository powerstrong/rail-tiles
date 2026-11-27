import data from './patterns.json';
import pictures from './pictures.generated.json';
import { PICTURE_CHAPTERS } from './pictures';
import { cluesOf, type CloudStage } from './model';
import type { Chapter } from '../stages/stages';

type Raw = Omit<CloudStage, 'label' | 'clues' | 'par'>;
/** Only painting counts toward par (× marks are free), so par is the picture's cells plus a
 * little room for fixing mistakes that grows with the board: 2 on small boards, 5 on 10×10. */
export const parFor = (goal: number[]) => goal.filter(Boolean).length + Math.max(2, Math.round(goal.length / 20));
const build = (s: Raw): CloudStage => ({ ...s,
  label: `STAGE ${Math.floor((s.number - 1) / 10) + 1}-${(s.number - 1) % 10 + 1}`,
  clues: cluesOf(s.goal, s.rows, s.cols), par: parFor(s.goal),
});
/** The first 30 are the original lessons (ids and progress unchanged); 31+ are hidden pictures. */
export const CLOUD_STAGES: CloudStage[] = [...(data as Raw[]), ...(pictures as Raw[])].map(build);
export const CLOUD_CHAPTERS: Chapter[] = [
  { number: 1, title: '한 땀과 쉼표', blurb: '붙은 묶음과 빈칸을 직접 익혀요', color: '#4775a1', start: 0, count: 10 },
  { number: 2, title: '가로가 세로에게', blurb: '채운 묶음을 닫고 다른 줄의 실마리로 써요', color: '#54866c', start: 10, count: 10 },
  { number: 3, title: '겹침의 전시회', blurb: '여러 배치가 겹치는 자리를 찾아 작품으로', color: '#93639d', start: 20, count: 10 },
  ...PICTURE_CHAPTERS.map((ch, i) => ({ number: 4 + i, title: ch.title, blurb: ch.blurb, color: ch.color, start: 30 + i * 10, count: ch.pictures.length })),
];
/** Pictures keep their name secret until cleared; the lessons show theirs from the start. */
export const revealName = (stage: CloudStage) => stage.answer ?? stage.title;
