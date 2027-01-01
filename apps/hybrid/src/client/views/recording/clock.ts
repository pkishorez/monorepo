import type { Mark } from '@kestack/plugin-voice';

export const clock = (ms: number) =>
  Math.floor(ms / 60000) +
  ':' +
  String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
  '.' +
  (Math.floor(ms / 100) % 10);
export const interval = (m: Mark) =>
  clock(m.atMs) + (m.endMs === undefined ? '' : '–' + clock(m.endMs));
