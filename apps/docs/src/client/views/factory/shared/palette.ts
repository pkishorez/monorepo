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

export const INK = '#22324a';

export const OTHERS = {
  strong: '#5a9fe0',
  soft: '#aed3f5',
  word: '#2e74b9',
  wordAtNight: '#8fc7f7',
} as const;

export const MINE = {
  strong: '#ff8038',
  soft: '#ffc680',
  pale: '#fff5e8',
  glass: '#9fcdf4',
  skylight: '#a9d3f6',
  word: '#db5613',
  wordAtNight: '#ff8f45',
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
  [MINE.pale]: '#efe6da',
  [MINE.glass]: '#ffb266',
  [MINE.skylight]: '#2b3d59',
} as const;
