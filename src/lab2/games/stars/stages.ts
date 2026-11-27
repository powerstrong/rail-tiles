import type { LabStage } from '../../types';
import type { Edge, Pt } from './model';

/**
 * The 15 constellations. Coordinates are in "star units" (about one finger apart); every
 * stage is checked by model.test.ts (one-stroke drawable, stars far enough apart, no line
 * passing over a star it does not end at).
 */
export interface StarsStage extends LabStage {
  /** Little picture shown when the constellation is finished. */
  icon: string;
  nodes: readonly Pt[];
  edges: readonly Edge[];
  /** Short line in the status bar before the first line is drawn (chapter 1 lessons). */
  tip?: string;
  /** After a failed try, glow the stars a drawing can start from. */
  startGlow?: boolean;
  /** Glow the start stars from the very beginning (the first lesson). */
  showStart?: boolean;
}

const C1 = '처음 별자리';
const C2 = '반짝 별자리';
const C3 = '커다란 별자리';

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

const big = bigStar();

export const stages: StarsStage[] = [
  // ---- chapter 1: the rule, one idea at a time
  {
    id: 's1', title: '산자리', chapter: C1, icon: '⛰️', startGlow: true, showStart: true,
    tip: '반짝이는 별을 누르고 선을 따라 쭉 그어요',
    nodes: [[0, 2], [1, 0], [2, 2]],
    edges: [[0, 1], [1, 2]],
  },
  {
    id: 's2', title: '세모자리', chapter: C1, icon: '🔺', startGlow: true,
    tip: '그린 선은 다시 못 지나가요',
    nodes: [[1, 0], [0, 2], [2, 2]],
    edges: [[0, 1], [1, 2], [2, 0]],
  },
  {
    id: 's3', title: '연자리', chapter: C1, icon: '🪁', startGlow: true,
    tip: '어느 별에서 시작할까요?',
    nodes: [[1, 0], [0, 1.2], [2, 1.2], [1, 3]],
    edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3]],
  },
  {
    id: 's4', title: '집자리', chapter: C1, icon: '🏠', startGlow: true,
    tip: '선이 3개 붙은 별에서 시작해 봐요',
    nodes: [[0, 3], [2, 3], [2, 1.2], [0, 1.2], [1, 0]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 2]],
  },
  {
    id: 's5', title: '리본자리', chapter: C1, icon: '🎀', startGlow: true,
    tip: '가운데 별은 두 번 지나가요',
    nodes: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
    edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [1, 4]],
  },

  // ---- chapter 2: bigger pictures, a few traps
  {
    id: 's6', title: '토끼자리', chapter: C2, icon: '🐰', startGlow: true,
    nodes: [[1, 0], [3, 0], [1, 2], [2, 2], [3, 2], [3, 4], [1, 4]],
    edges: [[2, 3], [3, 4], [4, 5], [5, 6], [6, 2], [2, 0], [0, 3], [3, 1], [1, 4]],
  },
  {
    id: 's7', title: '우산자리', chapter: C2, icon: '☂️', startGlow: true,
    nodes: [[2, 0], [0.7, 0.6], [0, 2], [2, 2], [4, 2], [3.3, 0.6], [2, 3.3], [1.1, 4]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3], [3, 6], [6, 7]],
  },
  {
    id: 's8', title: '고양이자리', chapter: C2, icon: '🐱',
    nodes: [[0, 0], [1.3, 1], [0, 2.4], [4, 0], [2.7, 1], [4, 2.4], [2, 3.8], [2, 2.2]],
    edges: [[0, 1], [0, 2], [1, 2], [3, 4], [3, 5], [4, 5], [1, 4], [5, 6], [6, 2], [2, 7], [7, 5]],
  },
  {
    id: 's9', title: '물고기자리', chapter: C2, icon: '🐟',
    nodes: [[0, 1.5], [1.5, 0], [1.5, 3], [3, 1.5], [4.2, 0.3], [4.2, 2.7]],
    edges: [[0, 1], [1, 3], [3, 2], [2, 0], [3, 4], [4, 5], [5, 3], [1, 2]],
  },
  {
    id: 's10', title: '기차자리', chapter: C2, icon: '🚂',
    nodes: [[0, 1.5], [2.5, 1.5], [4, 1.5], [4, 3], [2, 3], [0, 3], [2.5, 0], [4, 0], [1, 4.1], [3, 4.1], [0.8, 0.2]],
    edges: [[0, 1], [2, 3], [5, 0], [1, 6], [6, 7], [7, 2], [5, 8], [8, 4], [4, 9], [9, 3], [0, 10], [1, 2], [2, 4], [4, 1]],
  },

  // ---- chapter 3: big constellations, double lines (draw both!)
  {
    id: 's11', title: '고래자리', chapter: C3, icon: '🐳',
    nodes: [[0, 2], [1.5, 1], [3.5, 1], [4.5, 2.2], [3.5, 3.5], [1.5, 3.5], [5.6, 1], [5.6, 3.2], [1.5, -0.3], [2.5, 4.5]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 0], [0, 3], [3, 6], [6, 7], [7, 3], [1, 8], [1, 8], [5, 9], [9, 4]],
  },
  {
    id: 's12', title: '왕관자리', chapter: C3, icon: '👑',
    nodes: [[0, 4], [2, 4], [4, 4], [0, 2.8], [2, 2.8], [4, 2.8], [0, 0.4], [2, 0], [4, 0.4], [1, 1.7], [3, 1.7]],
    edges: [[0, 1], [1, 2], [0, 3], [2, 5], [3, 6], [6, 9], [9, 7], [7, 10], [10, 8], [8, 5], [1, 4], [1, 4], [9, 4], [4, 10], [3, 4], [4, 5], [3, 9], [10, 5]],
  },
  {
    id: 's13', title: '로켓자리', chapter: C3, icon: '🚀',
    nodes: [[2, 0], [1, 1.5], [3, 1.5], [1, 3.5], [3, 3.5], [-0.6, 4.3], [4.6, 4.3], [2, 5], [2, 2.5]],
    edges: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 4], [3, 5], [5, 1], [4, 6], [6, 2], [3, 7], [7, 4], [3, 7], [7, 4], [8, 2], [8, 3], [8, 4]],
  },
  {
    id: 's14', title: '나비자리', chapter: C3, icon: '🦋',
    nodes: [[2, 1.3], [2, 2.9], [0, 0], [0.3, 2.1], [0.6, 4], [4, 0], [3.7, 2.1], [3.4, 4], [1.4, -0.3], [2.6, -0.3]],
    edges: [[0, 1], [0, 2], [2, 3], [3, 0], [3, 1], [1, 4], [4, 3], [0, 5], [5, 6], [6, 0], [6, 1], [1, 7], [7, 6], [0, 8], [9, 0], [0, 1]],
  },
  {
    id: 's15', title: '별똥별자리', chapter: C3, icon: '🌠',
    nodes: big.nodes,
    edges: big.edges,
  },
];
