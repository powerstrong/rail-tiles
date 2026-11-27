/**
 * Where the animal palette goes and how big the grid can be, for the board area the lab gives us
 * (width × height in CSS px). Tries the palette under the grid (one or two rows) and beside it
 * (one or two columns), keeps the shape that gives the biggest grid with picks at least
 * `minPick` px, and then lets the picks grow into spare room so tall phones do not show a big
 * empty gap. Pure, so vitest can check every target phone.
 */
export interface Plan {
  mode: 'bottom' | 'side';
  /** Palette rows × columns. */
  rows: number;
  cols: number;
  /** Grid side (px). */
  g: number;
  /** Whole block (grid + palette), px. */
  bw: number;
  bh: number;
  gap: number;
  /** Smaller side of one pick button (px). */
  pick: number;
  key: string;
}

export function planLayout(w: number, h: number, n: number, short: boolean): Plan {
  const gap = short ? 4 : 8;
  // On the Flip cover a slightly smaller pick buys a much bigger grid.
  const minPick = short ? 32 : 44;
  // The palette strip is at least this thick (picks may be wider than this along the strip).
  const strip = short ? minPick : 56;
  const options: Plan[] = [];
  const W = Math.floor(w);
  const H = Math.floor(h);
  for (const lines of [1, 2]) {
    const across = Math.ceil(n / lines);
    const room = (g: number) => (g - (across - 1) * gap) / across; // pick size along the strip
    const thick = (left: number) => left / lines; // pick size across the strip, from what is left
    // palette under the grid: `lines` rows of `across` picks
    for (let g = Math.min(W, H); g >= 60; g--) {
      const along = room(g);
      const left = H - g - gap - (lines - 1) * gap;
      if (along < minPick || thick(left) < Math.min(strip, along)) continue;
      const grown = Math.min(thick(left), along * 1.25, 140);
      options.push({ mode: 'bottom', rows: lines, cols: across, g, bw: g, bh: g + gap + lines * grown + (lines - 1) * gap, gap, pick: Math.min(along, grown), key: '' });
      break;
    }
    // palette beside the grid: `lines` columns of `across` picks
    for (let g = Math.min(W, H); g >= 60; g--) {
      const along = room(g);
      const left = W - g - gap - (lines - 1) * gap;
      if (along < minPick || thick(left) < Math.min(strip, along)) continue;
      const grown = Math.min(thick(left), along * 1.25, 140);
      options.push({ mode: 'side', rows: across, cols: lines, g, bw: g + gap + lines * grown + (lines - 1) * gap, bh: g, gap, pick: Math.min(along, grown), key: '' });
      break;
    }
  }
  if (!options.length) {
    // Nothing fits the rules (very small window): plain palette row, shrink everything.
    const g = Math.max(60, Math.min(W, H / 1.22));
    return { mode: 'bottom', rows: 1, cols: n, g, bw: g, bh: g * 1.22, gap, pick: g / n, key: `f${g}` };
  }
  const best = Math.max(...options.map((o) => o.g));
  // Among (nearly) the biggest grids, the one with the biggest picks.
  const pick = options.filter((o) => o.g >= best - 4).sort((a, b) => b.pick - a.pick || b.g - a.g)[0];
  pick.key = `${pick.mode}${pick.rows}x${pick.cols}:${pick.g}:${Math.round(pick.bw)}x${Math.round(pick.bh)}`;
  return pick;
}
