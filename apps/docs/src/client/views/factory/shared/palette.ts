export const COLOURS = {
  clay: '#f7f9fb',
  grey: '#dde4eb',
  steel: '#8d9bab',
  dark: '#3b4757',
  glass: '#b7c6d6',
  moonlight: '#fff1e0',
  orange: '#a9bfd6',
  deepOrange: '#4d5f76',
  softOrange: '#d5e1ed',
  amber: '#f6e3c8',
  softAmber: '#fdf4e6',
  green: '#9db8b4',
  softGreen: '#f1f5f9',
  softTeal: '#dbe8f3',
} as const;

export const AT_NIGHT = {
  '#ffffff': '#8494aa',
  [COLOURS.clay]: '#66758b',
  [COLOURS.grey]: '#3d495b',
  [COLOURS.steel]: '#4a5668',
  [COLOURS.dark]: '#f3f6fa',
  [COLOURS.glass]: '#ffdcb8',
  [COLOURS.orange]: '#3f5a7a',
  [COLOURS.softOrange]: '#4f6580',
  [COLOURS.green]: '#5b7580',
  [COLOURS.softGreen]: '#75859b',
} as const;

export const OTHERS = {
  strong: COLOURS.steel,
  soft: COLOURS.grey,
  word: COLOURS.steel,
  wordAtNight: COLOURS.grey,
} as const;

export const MINE = {
  strong: COLOURS.orange,
  soft: COLOURS.softOrange,
  word: COLOURS.deepOrange,
  wordAtNight: COLOURS.softOrange,
} as const;
