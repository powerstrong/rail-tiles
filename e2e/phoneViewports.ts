/** The family's phones (portrait CSS viewports as an installed app). See docs/PHONE_LAYOUT.md. */
export interface Phone { name: string; width: number; height: number }

/** Installed-app heights. A browser tab is about BROWSER_BAR px shorter. */
export const PHONES: Phone[] = [
  { name: 's24plus', width: 384, height: 832 },
  { name: 'fold5-cover', width: 344, height: 882 },
  { name: 'fold5-main', width: 690, height: 829 },
  { name: 'fold5-main-land', width: 829, height: 690 },
  { name: 'fold6-cover', width: 369, height: 905 },
  { name: 'fold6-main', width: 707, height: 823 },
  { name: 'fold6-main-land', width: 823, height: 707 },
];
export const BROWSER_BAR = 90;

/** Every phone twice: as the installed app and in a browser tab. */
export const PHONE_VIEWPORTS = PHONES.flatMap(p => [
  { ...p, label: `${p.name}-app` },
  { name: p.name, width: p.width, height: p.height - BROWSER_BAR, label: `${p.name}-web` },
]);
