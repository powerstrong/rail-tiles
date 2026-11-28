const paths = {
  back: 'm15 5-7 7 7 7',
  moon: 'M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  sound: 'M4 9h4l4-4v14l-4-4H4ZM16 8q4 4 0 8m3-11q6 7 0 14',
  mute: 'M4 9h4l4-4v14l-4-4H4Zm12 1 5 5m0-5-5 5',
  story: 'M12 6C9 4 5 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-2-1-6-1-9 1Zm0 0v14',
  undo: 'm9 5-5 5 5 5m-5-5h10a5 5 0 0 1 0 10h-3',
  reset: 'M19 9a8 8 0 1 0 1 7m-1-12v5h-5',
  hint: 'M9 18h6m-5 3h4m-5-6v-1a6 6 0 1 1 6 0v1Z',
  save: 'M3 5h18v14H3Zm0 1 9 7 9-7',
  restore: 'M4 13v7h16v-7M12 3v12m-4-4 4 4 4-4',
  rating: 'M8 5H5v16h14V5h-3M8 3h8v4H8Zm1 9h6m-6 4h6',
  calendar: 'M4 5h16v15H4Zm0 5h16M8 3v4m8-4v4',
  check: 'm5 12 4 4 10-9',
  lock: 'M6 11h12v9H6Zm2 0V7a4 4 0 0 1 8 0v4m-4 4v2',
  help: 'M8 8a4 4 0 1 1 7 3c-2 1-3 2-3 4m0 4h.01',
  zoomIn: 'M15.5 15.5 21 21M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM7 10h6m-3-3v6',
  zoomOut: 'M15.5 15.5 21 21M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM7 10h6',
  map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3Zm6-3v15m6-12v15',
  paint: 'm14 6 4-4 4 4-4 4-5 5-4-4 5-5ZM9 13c-5-1-5 2-5 4l-2 4h5c3 0 5-2 4-5',
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
  </svg>;
}
