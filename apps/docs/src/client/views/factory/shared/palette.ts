export const AIR = { day: '#e6edf4', night: '#1b2431' } as const;

export const COLOURS = {
  clay: '#f7f9fb',
  grey: '#dde4eb',
  steel: '#8d9bab',
  dark: '#3b4757',
  glass: '#b7c6d6',
  moonlight: '#fff1e0',
  ice: '#a9bfd6',
  softIce: '#d5e1ed',
  cream: '#f6e3c8',
  softCream: '#fdf4e6',
  frost: '#9db8b4',
  snow: '#f1f5f9',
} as const;

export const OTHERS = {
  strong: '#5fa8ea',
  soft: '#b6dafa',
  ink: '#203451',
  word: '#184f9a',
  wordAtNight: '#c1eaff',
} as const;

export const MINE = {
  strong: '#ff8f66',
  soft: '#ffd684',
  pale: '#fff1d8',
  glass: '#8cc4f0',
  skylight: '#cfe8fb',
  ink: '#561a34',
  word: '#a8204c',
  wordAtNight: '#ffdf8e',
} as const;

export const AT_NIGHT = {
  '#ffffff': '#8494aa',
  [COLOURS.clay]: '#66758b',
  [COLOURS.grey]: '#3d495b',
  [COLOURS.steel]: '#4a5668',
  [COLOURS.dark]: '#f3f6fa',
  [COLOURS.glass]: '#ffdcb8',
  [COLOURS.ice]: '#3f5a7a',
  [COLOURS.softIce]: '#4f6580',
  [COLOURS.frost]: '#5b7580',
  [COLOURS.snow]: '#75859b',
  [MINE.pale]: '#f3e6d2',
  [MINE.glass]: '#ffb95c',
  [MINE.skylight]: '#2b3d59',
} as const;
