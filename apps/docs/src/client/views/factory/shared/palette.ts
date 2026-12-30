export const AIR = { day: '#e6edf4', night: '#1b2431' } as const;

export const COLOURS = {
  clay: '#f7f9fb',
  grey: '#dde4eb',
  steel: '#8d9bab',
  glass: '#b7c6d6',
  moonlight: '#f3f6ff',
  ice: '#a9bfd6',
  softIce: '#d5e1ed',
  cream: '#f6e3c8',
  softCream: '#fdf4e6',
  frost: '#9db8b4',
  snow: '#f1f5f9',
  flake: '#a3b9d1',
} as const;

export const WORD = { day: '#2b426b', night: '#cfe3ff' } as const;

export const INK = '#172550' as const;

export const OTHERS = { strong: '#74b7f7', soft: '#bcdcfa' } as const;

export const MINE = {
  strong: '#ff8f5c',
  roof: '#e8602c',
  soft: '#ffc587',
  pale: '#fff8f1',
  glass: '#86b9f0',
} as const;

export const AT_NIGHT = {
  '#ffffff': '#8494aa',
  [COLOURS.clay]: '#66758b',
  [COLOURS.grey]: '#3d495b',
  [COLOURS.steel]: '#4a5668',
  [COLOURS.glass]: '#cfdff2',
  [COLOURS.ice]: '#3f5a7a',
  [COLOURS.softIce]: '#4f6580',
  [COLOURS.frost]: '#5b7580',
  [COLOURS.snow]: '#75859b',
  [COLOURS.flake]: '#ffffff',
} as const;
