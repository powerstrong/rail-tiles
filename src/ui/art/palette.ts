/** Single source of colour for all SVG art. Warm, bright, slightly desaturated toy-board tones. */
export const C = {
  grass: '#c7d9ab',
  grassAlt: '#c0d3a0',
  grassSide: '#9eb880',
  grassTuft: '#abc18d',
  grassHi: '#e2edca',
  flowerA: '#FFF6E2',
  flowerB: '#F7B9A8',
  flowerCenter: '#F4C24F',

  boardWood: '#cfab7e',
  boardWoodDark: '#956e4e',
  boardWoodHi: '#e8ca9e',
  boardInset: '#a58964',

  ballast: '#eddfc6',
  ballastEdge: '#c9b595',
  ballastFixed: '#E2D3B3',
  tie: '#ad835d',
  tieDark: '#826347',
  steel: '#505965',
  steelHi: '#e5e6e2',
  steelPlate: '#B9BEC9',
  switchBed: '#D8EDE3',

  stone: '#E3DACB',
  stoneSide: '#C2B5A0',
  bolt: '#A69780',
  paving: '#F3EBD9',
  platform: '#FFF5DF',
  platformEdge: '#D9CAB0',
  stopTint: '#F8DFA6',

  treeDark: '#397F59',
  tree: '#58A773',
  treeHi: '#91CB8E',
  treeAlt: '#70B77B',
  trunk: '#8C5E3C',

  rock: '#ABAFB8',
  rockDark: '#8A8F9B',
  rockHi: '#D3D6DC',

  mountain: '#BDA281',
  mountainShade: '#988064',
  mountainHi: '#D4BC96',
  foothill: '#9FAF79',
  snow: '#FFFCF5',

  deck: '#D7AC7A',
  deckDark: '#A87B4E',
  deckHi: '#E9C899',

  tunnelA: '#8E6BD1',
  tunnelB: '#3A9AD9',
  tunnelC: '#E0679A',
  portal: '#2B2A36',

  water: '#86CDEB',
  waterDeep: '#68B7DD',
  waterHi: '#C4EAF7',

  houseWall: '#FFF1DA',
  houseRoof: '#D86B5A',
  houseRoofShade: '#B95646',

  trainRed: '#E5584F',
  trainRedDark: '#BF423B',
  trainRedHi: '#F58270',
  skin: '#F7D2B4',
  trainWindow: '#A9DFDF',
  trainWindowHi: '#E4F6EC',
  coal: '#252D39',
  brass: '#DDA74B',
  brassHi: '#FFE2A0',
  cream: '#FFF3DC',
  ink: '#3A3846',
  inkSoft: '#5A5868',
  teal: '#2F7F78',
  tealHi: '#4FA59C',
  tealDark: '#24645F',
  amber: '#EE8E3E',
  amberHi: '#F6B067',
  amberDark: '#BC702F',
  gold: '#F6C443',

  riderA: '#EC6A8E',
  riderB: '#3F8BD9',
  riderC: '#E3AE1F',

  danger: '#E24C4B',
  shadow: 'rgba(70, 45, 20, 0.16)',
} as const;

/** Each delivery passenger's colour: their shirt, their pickup pad and their destination house. */
export const RIDER_COLORS: Record<string, string> = { A: C.riderA, B: C.riderB, C: C.riderC };
