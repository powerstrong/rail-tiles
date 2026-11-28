export const ART_ROOT = 'art/v1/';
export const ART_CACHE_LIMIT = 12 * 1024 * 1024;
export const ART_DEPLOY_LIMIT = 28 * 1024 * 1024;

export const artFormats = {
  title: { width: 640, height: 400, cap: [120, 260] },
  map: { width: 384, height: 512, cap: [90, 210] },
  header: { width: 560, height: 280, cap: [80, 180] },
  scene: { width: 560, height: 300, cap: [120, 280] },
  cover: { width: 360, height: 180, cap: [35, 80] },
  host: { width: 256, height: 320, cap: [25, 70] },
  gift: { width: 240, height: 200, cap: [20, 55] },
  lab: { width: 320, height: 200, cap: [35, 85] },
  postcard: { width: 320, height: 200, cap: [40, 100] },
  atlas: { width: 640, height: 1000, cap: [160, 380] },
  vignette: { width: 320, height: 240, cap: [35, 90] },
} as const;

export type ArtFormat = keyof typeof artFormats;

export function artPath(id: string, scale: 1 | 2) {
  return `${ART_ROOT}${id}@${scale}x.webp`;
}
