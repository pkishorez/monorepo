import { between, lightTheme, type Theme } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { AIR, AT_NIGHT } from './palette.ts';

type Air = Pick<
  Theme,
  'back' | 'ground' | 'zenith' | 'key' | 'sky' | 'tint' | 'fall' | 'lamp'
> & { readonly cloud: string };

const HOURS = [0, 0.3, 0.47, 0.53, 0.7, 1] as const;
const DARKNESS = [0, 0.05, 0.4, 0.55, 0.85, 1] as const;

const STUDIO: readonly Air[] = [
  {
    back: AIR.day,
    ground: '#f3f6f9',
    zenith: '#d3e0ec',
    cloud: '#ffffff',
    key: [0.92, 0.88, 0.83],
    sky: 1.03,
    tint: [0.95, 0.99, 1.06],
    fall: 0,
    lamp: { turn: -48, up: 46 },
  },
  {
    back: '#d3dde8',
    ground: '#e2e8ef',
    zenith: '#b9c9da',
    cloud: '#f0f4f8',
    key: [0.7, 0.68, 0.7],
    sky: 0.86,
    tint: [0.93, 0.98, 1.1],
    fall: 0.1,
    lamp: { turn: 60, up: 26 },
  },
  {
    back: '#8fa3c0',
    ground: '#b3c1d1',
    zenith: '#8296ae',
    cloud: '#c5d0dd',
    key: [0.08, 0.08, 0.1],
    sky: 0.72,
    tint: [0.9, 0.97, 1.14],
    fall: 0.2,
    lamp: { turn: 80, up: 16 },
  },
  {
    back: '#8fa3c0',
    ground: '#b3c1d1',
    zenith: '#8296ae',
    cloud: '#c5d0dd',
    key: [0.08, 0.08, 0.1],
    sky: 0.72,
    tint: [0.9, 0.97, 1.14],
    fall: 0.2,
    lamp: { turn: -80, up: 16 },
  },
  {
    back: '#3f4f64',
    ground: '#4d5d73',
    zenith: '#2f3d50',
    cloud: '#6b7b91',
    key: [0.4, 0.45, 0.55],
    sky: 0.6,
    tint: [0.88, 0.96, 1.16],
    fall: 0.25,
    lamp: { turn: -40, up: 28 },
  },
  {
    back: AIR.night,
    ground: '#2b3747',
    zenith: '#111823',
    cloud: '#4a586c',
    key: [0.86, 0.95, 1.12],
    sky: 0.6,
    tint: [0.9, 0.97, 1.14],
    fall: 0.35,
    lamp: { turn: 54, up: 42 },
  },
];

const DAY: readonly Partial<Air>[] = [
  { ground: '#dbe8f3', fall: 0 },
  { ground: '#c4d3e1', fall: 0 },
  { ground: '#93a6bc', fall: 0 },
  { ground: '#93a6bc', fall: 0 },
  { ground: '#334256', fall: 0 },
  { ground: '#182230', fall: 0 },
];

const paintsAt = (darkness: number) =>
  Object.fromEntries(
    Object.entries(AT_NIGHT).map(([day, night]) => [
      day,
      `#${new THREE.Color(day).lerp(new THREE.Color(night), darkness).getHexString()}`,
    ]),
  );

const themeOf = (
  { cloud, ...air }: Air,
  darkness: number,
  more: { readonly sheen: number; readonly water: number },
): Theme => ({
  ...lightTheme,
  ...air,
  ...more,
  front: 1.6,
  rim: 0.2 * darkness,
  paints: paintsAt(darkness),
  colours: {
    ...lightTheme.colours,
    frame: cloud,
  },
});

const darknessOf = (i: number) => DARKNESS[i] ?? 0;

const studios = STUDIO.map((air, i) =>
  themeOf(air, darknessOf(i), { sheen: 0.012, water: 0 }),
);
const days = STUDIO.map((air, i) =>
  themeOf({ ...air, ...DAY[i] }, darknessOf(i), { sheen: 0.012, water: 0.45 }),
);

const hourOf = (themes: readonly Theme[], night: number): Theme => {
  const i = Math.max(0, HOURS.findIndex((hour) => night <= hour) - 1);
  const [from = lightTheme, to = from] = themes.slice(i, i + 2);
  const [start = 0, end = 1] = HOURS.slice(i, i + 2);
  return between(from, to, (night - start) / (end - start));
};

export const lightAt = (night: number, outside: number) =>
  between(hourOf(studios, night), hourOf(days, night), outside);
