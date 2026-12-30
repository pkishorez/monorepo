export const AIR = { day: '#e6edf4', night: '#1b2431' } as const;

export const COLOURS = {
  clay: '#f7f9fb',
  grey: '#dde4eb',
  steel: '#8d9bab',
  glass: '#b7c6d6',
  moonlight: '#f3f6ff',
  ice: '#a9bfd6',
  softIce: '#d5e1ed',
  frost: '#9db8b4',
  snow: '#f1f5f9',
  flake: '#a6c3df',
} as const;

export const SUN = {
  top: '#ffd58f',
  bottom: '#f79a55',
  gleam: '#fffaf0',
  shine: '#ffd9a3',
} as const;

export const BALL = '#ffffff' as const;

export const WORD = { day: '#57433b', night: '#f6eadd' } as const;

export const INK = '#3a2b27' as const;

export const OTHERS = {
  strong: '#d3bda6',
  soft: '#ebdfd1',
} as const;

export const MINE = {
  strong: '#ff8f5c',
  roof: '#e8602c',
  soft: '#ffc587',
  pale: '#fff8f1',
  glass: '#57433b',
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
