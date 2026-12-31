export const AIR = { day: '#e6edf4', night: '#1b2431' } as const;

export const COLOURS = {
  steel: '#8d9bab',
  moonlight: '#f3f6ff',
  snow: '#f1f5f9',
  drift: '#eaf0f6',
  print: '#cbd7e4',
  flake: '#a6c3df',
  silk: '#fffdfb',
} as const;

export const TOWN = {
  walls: ['#fbf4ea', '#f6e6d8', '#f3ead6', '#eef0e4'],
  roofs: ['#e3a58c', '#e9c793', '#a9bfa0', '#c9a992', '#dcb8a6'],
  trees: ['#a3bd97', '#b9cda9', '#8fae88', '#c9d8b8', '#aac39d'],
  pines: ['#7fa081', '#93b18f', '#6f9276'],
  wood: ['#93a898', '#a5b8a6', '#82988a'],
  cars: ['#ffffff', '#fbf4ea', '#e3a58c', '#e9c793', '#a9bfa0'],
} as const;

export const SPRING = {
  lawns: ['#b9cf9a', '#c4d6a4', '#aec78f', '#cbdaab'],
  trees: [
    '#ffcbaa',
    '#ffb892',
    '#ffe0bd',
    '#fff3e4',
    '#8fb87c',
    '#a5c78c',
    '#7fab72',
  ],
  pines: ['#5f9468', '#74a676', '#4f845c'],
  roofs: ['#ec8258', '#f2b45c', '#86ad78', '#cf8a63', '#f09a78'],
  flowers: ['#ff8f5c', '#ffc587', '#fff8f1', '#f2b45c', '#ffb08a'],
  petal: { day: '#ffa67c', night: '#ffd2b5' },
} as const;

export const SUN = {
  heart: '#fffdf0',
  body: '#ffee9e',
  edge: '#ffd257',
  shine: '#ffe08a',
} as const;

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
  [COLOURS.steel]: '#4a5668',
  [COLOURS.snow]: '#75859b',
  [COLOURS.drift]: '#3d4a5d',
  [COLOURS.print]: '#1f2938',
  [COLOURS.flake]: '#ffffff',
} as const;
