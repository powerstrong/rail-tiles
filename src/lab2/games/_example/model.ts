import type { LabStars } from '../../types';

/** Pure rules for the example: tap every tile to light it. Kept React-free so vitest can check it. */
export interface TapState {
  size: number;
  lit: boolean[];
  taps: number;
}

export const start = (size: number): TapState => ({ size, lit: Array(size * size).fill(false), taps: 0 });

export function tap(s: TapState, i: number): TapState {
  const lit = s.lit.slice();
  lit[i] = !lit[i];
  return { ...s, lit, taps: s.taps + 1 };
}

export const solved = (s: TapState) => s.lit.every(Boolean);

/** Par is one tap per tile: ★★★ at par, ★★ within 2 extra taps, ★ otherwise. */
export function starsFor(s: TapState): LabStars {
  const par = s.size * s.size;
  return s.taps <= par ? 3 : s.taps <= par + 2 ? 2 : 1;
}

/** The first dark tile, for the hint. */
export const hint = (s: TapState) => s.lit.findIndex((x) => !x);
