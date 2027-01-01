import type { Marker } from '../../../../plugins/audio-recorder/index.ts';

export const clock = (ms: number) =>
  Math.floor(ms / 60000) +
  ':' +
  String(Math.floor(ms / 1000) % 60).padStart(2, '0') +
  '.' +
  (Math.floor(ms / 100) % 10);
export const interval = (m: Marker) =>
  clock(m.atMs) + (m.endMs === undefined ? '' : '–' + clock(m.endMs));
