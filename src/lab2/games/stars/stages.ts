import type { LabStage } from '../../types';
import type { Edge, Graph, Pt } from './model';

/**
 * The 30 constellations in 6 chapters of 5. Coordinates are in "star units" (about one finger
 * apart); every stage is checked by model.test.ts (one-stroke drawable, stars far enough apart,
 * no line passing over a star it does not end at, hints always finish).
 * Each chapter brings one new idea: start stars, double lines, arrows, locks, a fixed start.
 * Stage ids stay with their picture (saved stars follow the picture, not the number).
 */
export interface StarsStage extends LabStage, Graph {
  /** Little picture shown when the constellation is finished. */
  icon: string;
  /** Short line in the status bar before the first line is drawn (lessons). */
  tip?: string;
  /** Glow the start stars after the first failed try (otherwise after the second). */
  startGlow?: boolean;
  /** Glow the start stars from the very beginning, with a finger showing the way (the first lesson). */
  showStart?: boolean;
  /** Show how many lines touch each star before the drawing starts (the start-star lesson). */
  showDegrees?: boolean;
  /** Warn as soon as a try can no longer be finished (easy chapters). */
  warn?: boolean;
}

const C1 = '처음 별자리';
const C2 = '반짝 별자리';
const C3 = '두 줄 별자리';
const C4 = '화살표 별자리';
const C5 = '열쇠 별자리';
const C6 = '커다란 별자리';

/** A five-pointed star (outer tips, inner corners) with a shooting-star tail, for the finale. */
function bigStar(): { nodes: Pt[]; edges: Edge[] } {
  const cx = 2.6, cy = 2.6, R = 2.6, r = R * 0.382;
  const nodes: Pt[] = [];
  for (let k = 0; k < 5; k++) {
    const a = ((-90 + 72 * k) * Math.PI) / 180;
    nodes.push([+(cx + R * Math.cos(a)).toFixed(2), +(cy + R * Math.sin(a)).toFixed(2)]);
  }
  for (let k = 0; k < 5; k++) {
    const a = ((-90 + 36 + 72 * k) * Math.PI) / 180;
    nodes.push([+(cx + r * Math.cos(a)).toFixed(2), +(cy + r * Math.sin(a)).toFixed(2)]);
  }
  const edges: Edge[] = [];
  for (let k = 0; k < 5; k++) {
    const tip = k, inR = 5 + k, inL = 5 + ((k + 4) % 5);
    edges.push([tip, inR], [tip, inL]); // star outline
    edges.push([inR, 5 + ((k + 1) % 5)]); // inner pentagon (the middle of the star's lines)
  }
  // Outer pentagon ring through the tips.
  for (let k = 0; k < 5; k++) edges.push([k, (k + 1) % 5]);
  // Shooting-star tail from the lower-left tip.
  nodes.push([0.1, 5.6]);
  edges.push([3, 10]);
  return { nodes, edges };
}

/** A flower: 4 petals (each a little triangle with the centre) and a leaf on the stem. */
function flower(): { nodes: Pt[]; edges: Edge[] } {
  const c: Pt = [2, 2];
  const R = 1.9;
  const nodes: Pt[] = [c];
  for (const a of [-110, -70, -20, 20, 70, 110, 160, 200]) {
    const t = (a * Math.PI) / 180;
    nodes.push([+(c[0] + R * Math.cos(t)).toFixed(2), +(c[1] + R * Math.sin(t)).toFixed(2)]);
  }
  const edges: Edge[] = [];
  for (let p = 0; p < 4; p++) {
    const a = 1 + 2 * p, b = 2 + 2 * p;
    edges.push([0, a], [a, b], [b, 0]);
  }
  // Stem and leaf from the lower-right petal star (node 5, at 70°).
  nodes.push([2.75, 5.3], [3.95, 4.5]);
  edges.push([5, 9], [9, 10], [10, 5]);
  return { nodes, edges };
}

const big = bigStar();
const flo = flower();

export const stages: StarsStage[] = [
  // ---- chapter 1: the rule, one idea at a time
  {
    id: 's1', title: '산자리', chapter: C1, icon: '⛰️', startGlow: true, showStart: true, warn: true,
    tip: '반짝이는 별을 누르고 선을 따라 쭉 그어요',
    nodes: [[0, 2], [1, 0], [2, 2]],
    edges: [[0, 1], [1, 2]],
  },
  {
    id: 's2', title: '세모자리', chapter: C1, icon: '🔺', startGlow: true, warn: true,
    tip: '그린 선은 다시 못 지나가요',
    nodes: [[1, 0], [0, 2], [2, 2]],
    edges: [[0, 1], [1, 2], [2, 0]],
  },
  {
    id: 's3', title: '연자리', chapter: C1, icon: '🪁', startGlow: true, warn: true,
    tip: '어느 별에서 시작할까요?',
    nodes: [[1, 0], [0, 1.2], [2, 1.2], [1, 3]],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]],
  },
  {
    id: 's4', title: '집자리', chapter: C1, icon: '🏠', startGlow: true, warn: true, showDegrees: true,
    tip: '숫자는 붙은 선의 개수! 홀수(1, 3, 5)인 별에서 시작해요',
    nodes: [[0, 3], [2, 3], [2, 1.2], [0, 1.2], [1, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 2]],
  },
  {
    id: 's5', title: '리본자리', chapter: C1, icon: '🎀', startGlow: true, warn: true,
    tip: '가운데 별은 두 번 지나가요',
    nodes: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [1, 4]],
  },

  // ---- chapter 2: bigger pictures, a few traps
  {
    id: 's6', title: '토끼자리', chapter: C2, icon: '🐰', startGlow: true, warn: true,
    nodes: [[1, 0], [3, 0], [1, 2], [2, 2], [3, 2], [3, 4], [1, 4]],
    edges: [[2, 3], [3, 4], [4, 5], [5, 6], [6, 2], [2, 0], [0, 3], [3, 1], [1, 4]],
  },
  {
    id: 's7', title: '우산자리', chapter: C2, icon: '☂️', startGlow: true, warn: true, showDegrees: true,
    tip: '선이 1개인 별도 홀수예요. 거기서 시작해도 돼요',
    nodes: [[2, 0], [0.7, 0.6], [0, 2], [2, 2], [4, 2], [3.3, 0.6], [2, 3.3], [1.1, 4]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3], [3, 6], [6, 7]],
  },
  {
    id: 's9', title: '물고기자리', chapter: C2, icon: '🐟', warn: true,
    nodes: [[0, 1.5], [1.5, 0], [1.5, 3], [3, 1.5], [4.2, 0.3], [4.2, 2.7]],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 5], [5, 3], [1, 2]],
  },
  {
    id: 's8', title: '고양이자리', chapter: C2, icon: '🐱', warn: true,
    nodes: [[0, 0], [1.3, 1], [0, 2.4], [4, 0], [2.7, 1], [4, 2.4], [2, 3.8], [2, 2.2]],
    edges: [[0, 1], [0, 2], [1, 2], [3, 4], [3, 5], [4, 5], [1, 4], [5, 6], [6, 2], [2, 7], [7, 5]],
  },
  {
    id: 'h1', title: '하트자리', chapter: C2, icon: '💖', warn: true,
    nodes: [[1, 0], [2, 0.9], [3, 0], [4, 1.2], [3.2, 2.8], [2, 4], [0.8, 2.8], [0, 1.2], [2, 2.3]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [6, 7], [7, 0], [1, 8], [8, 6], [8, 4], [8, 5]],
  },

  // ---- chapter 3: double lines (draw both!)
  {
    id: 'd1', title: '막대사탕자리', chapter: C3, icon: '🍭',
    tip: '두 줄은 하나씩! 갔다가 돌아와요',
    nodes: [[1, 0], [0, 1.2], [2, 1.2], [1, 2.4], [1, 4]],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [3, 4]],
  },
  {
    id: 's11', title: '고래자리', chapter: C3, icon: '🐳',
    nodes: [[0, 2], [1.5, 1], [3.5, 1], [4.5, 2.2], [3.5, 3.5], [1.5, 3.5], [5.6, 1], [5.6, 3.2], [1.5, -0.3], [2.5, 4.5]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 0], [0, 3], [3, 6], [6, 7], [7, 3], [1, 8], [1, 8], [5, 9], [9, 4]],
  },
  {
    id: 's13', title: '로켓자리', chapter: C3, icon: '🚀',
    nodes: [[2, 0], [1, 1.5], [3, 1.5], [1, 3.5], [3, 3.5], [-0.6, 4.3], [4.6, 4.3], [2, 5], [2, 2.5]],
    edges: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [3, 5], [5, 1], [4, 6], [6, 2], [3, 7], [7, 4], [3, 7], [7, 4], [8, 2], [8, 3], [8, 4]],
  },
  {
    id: 's12', title: '왕관자리', chapter: C3, icon: '👑',
    nodes: [[0, 4], [2, 4], [4, 4], [0, 2.8], [2, 2.8], [4, 2.8], [0, 0.4], [2, 0], [4, 0.4], [1, 1.7], [3, 1.7]],
    edges: [[0, 1], [1, 2], [0, 3], [2, 5], [3, 6], [6, 9], [9, 7], [7, 10], [10, 8], [8, 5], [1, 4], [1, 4], [9, 4], [4, 10], [3, 4], [4, 5], [3, 9], [10, 5]],
  },

  {
    id: 'd2', title: '돛단배자리', chapter: C3, icon: '⛵',
    nodes: [[0, 3], [4, 3], [3.2, 4.2], [0.8, 4.2], [2, 3], [2, 0], [2, 1.5], [3.4, 1.9], [0.6, 0.4]],
    edges: [[0, 4], [4, 1], [1, 2], [2, 3], [3, 0], [4, 6], [6, 5], [5, 7], [7, 4], [6, 7], [5, 8], [5, 8]],
  },

  // ---- chapter 4: one-way arrows
  {
    id: 'a1', title: '깃발자리', chapter: C4, icon: '🚩',
    tip: '화살표가 있는 선은 화살표 쪽으로만 가요',
    nodes: [[0, 0], [0, 1.9], [2.3, 0.95], [0, 3.9], [1.4, 3.9]],
    edges: [[0, 2], [2, 1], [1, 0], [1, 3], [3, 4]],
    arrows: [3, 4],
  },
  {
    id: 'a2', title: '텐트자리', chapter: C4, icon: '⛺',
    nodes: [[2, 0], [0, 3], [4, 3], [2, 3], [2, 1.7]],
    edges: [[1, 0], [0, 2], [1, 3], [3, 2], [3, 4], [4, 0]],
    arrows: [0, 5],
  },
  {
    id: 'a3', title: '보석자리', chapter: C4, icon: '💎',
    nodes: [[1, 0], [3, 0], [0, 1.3], [2, 1.3], [4, 1.3], [2, 3.8]],
    edges: [[2, 0], [1, 4], [2, 3], [3, 4], [0, 3], [3, 1], [2, 5], [4, 5]],
    arrows: [1, 6],
  },
  {
    id: 'a4', title: '오두막자리', chapter: C4, icon: '🛖',
    nodes: [[0, 4], [3, 4], [3, 1.8], [0, 1.8], [1.5, 0], [1.5, 4], [1.5, 2.9]],
    edges: [[0, 5], [5, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 2], [6, 5], [6, 3], [2, 6]],
    arrows: [0, 7, 9],
  },
  {
    id: 'a5', title: '성자리', chapter: C4, icon: '🏰',
    nodes: [[0, 4], [2, 4], [4, 4], [4, 1.6], [2, 1.6], [0, 1.6], [1, 0.3], [3, 0.3]],
    edges: [[0, 1], [1, 2], [2, 3], [4, 3], [4, 5], [5, 0], [5, 6], [6, 4], [4, 7], [3, 7]],
    arrows: [0, 3, 9],
  },

  // ---- chapter 5: keys and locks
  {
    id: 'k2', title: '나무자리', chapter: C5, icon: '🌲',
    tip: '🔒 선은 🔑 선을 먼저 그려야 열려요',
    nodes: [[2, 0], [0.8, 1.4], [3.2, 1.4], [0, 2.8], [4, 2.8], [2, 2.8], [2, 4.1]],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [3, 5], [5, 4], [4, 2], [1, 5], [5, 2], [5, 6]],
    locks: [[3, 7]],
  },
  {
    id: 'k3', title: '눈사람자리', chapter: C5, icon: '⛄',
    nodes: [[2, 0], [1.2, 1], [2.8, 1], [2, 2], [0.6, 3.3], [3.4, 3.3], [2, 4.6], [-0.6, 2.2], [4.6, 2.2]],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 6], [6, 5], [5, 3], [4, 5], [4, 7], [5, 8]],
    locks: [[0, 10]],
  },
  {
    id: 'k4', title: '자동차자리', chapter: C5, icon: '🚗',
    nodes: [[0, 3], [5, 3], [5, 1.9], [3.6, 1.9], [2.8, 0.6], [1.4, 0.6], [0.9, 1.9], [-0.4, 1.9], [1.2, 4.2], [3.8, 4.2], [1.2, 3], [3.8, 3]],
    edges: [[0, 7], [7, 6], [6, 5], [5, 4], [4, 3], [3, 2], [2, 1], [1, 11], [11, 10], [10, 0], [6, 3], [10, 8], [10, 8], [11, 9], [11, 9]],
    locks: [[0, 5], [11, 8]],
  },
  {
    id: 'k1', title: '사탕자리', chapter: C5, icon: '🍬',
    nodes: [[0, 0.2], [0, 2.2], [1.3, 1.2], [3.3, 1.2], [4.6, 0.2], [4.6, 2.2], [2.3, 0.2], [2.3, 2.2]],
    edges: [[2, 0], [0, 1], [1, 2], [2, 6], [6, 3], [3, 7], [7, 2], [3, 4], [4, 5], [5, 3]],
    locks: [[9, 7]],
  },
  {
    id: 'k5', title: '거북이자리', chapter: C5, icon: '🐢',
    nodes: [[2, 2], [2, 0.6], [3.3, 1.3], [3.3, 2.7], [2, 3.4], [0.7, 2.7], [0.7, 1.3], [4.6, 2], [0.4, 0], [0.4, 4]],
    edges: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [2, 7], [7, 3], [6, 8], [8, 1], [5, 9], [9, 4]],
    locks: [[0, 2], [5, 6]],
  },

  // ---- chapter 6: big constellations, everything together
  {
    id: 'm1', title: '오리자리', chapter: C6, icon: '🦆',
    nodes: [[1, 0], [0, 0.9], [1.8, 1.2], [1, 1.8], [0, 3], [2, 2.6], [4.2, 2.2], [3.6, 4], [1.2, 4.4]],
    edges: [[0, 1], [1, 3], [2, 3], [2, 0], [4, 3], [2, 5], [4, 5], [5, 6], [6, 7], [7, 8], [8, 4], [5, 7], [4, 7]],
    arrows: [2, 4],
  },
  {
    id: 's10', title: '기차자리', chapter: C6, icon: '🚂',
    nodes: [[0, 1.5], [2.5, 1.5], [4, 1.5], [4, 3], [2, 3], [0, 3], [2.5, 0], [4, 0], [1, 4.1], [3, 4.1], [0.8, 0.2]],
    edges: [[0, 1], [2, 3], [5, 0], [1, 6], [6, 7], [7, 2], [5, 8], [8, 4], [4, 9], [9, 3], [0, 10], [1, 2], [2, 4], [4, 1]],
  },
  {
    id: 'm2', title: '꽃자리', chapter: C6, icon: '🌸',
    tip: '🚀 별에서 출발해요',
    start: 10,
    nodes: flo.nodes,
    edges: flo.edges,
    locks: [[0, 6]],
  },
  {
    id: 's14', title: '나비자리', chapter: C6, icon: '🦋',
    nodes: [[2, 1.3], [2, 2.9], [0, 0], [0.3, 2.1], [0.6, 4], [4, 0], [3.7, 2.1], [3.4, 4], [1.4, -0.3], [2.6, -0.3]],
    edges: [[0, 1], [0, 2], [2, 3], [3, 0], [3, 1], [1, 4], [4, 3], [0, 5], [5, 6], [6, 0], [6, 1], [1, 7], [7, 6], [0, 8], [9, 0], [0, 1]],
  },
  {
    id: 's15', title: '별똥별자리', chapter: C6, icon: '🌠',
    nodes: big.nodes,
    edges: big.edges,
  },
];
