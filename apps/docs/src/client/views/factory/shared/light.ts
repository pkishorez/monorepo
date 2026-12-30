import { between, lightTheme, type Theme } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { AIR, AT_NIGHT } from './palette.ts';

type Air = Pick<
  Theme,
  'back' | 'ground' | 'zenith' | 'key' | 'sky' | 'tint' | 'fall' | 'lamp'
> & { readonly cloud: string };

const HAZE = 0.016;
const HOURS = [0, 0.5, 1] as const;

const STUDIO: readonly Air[] = [
  {
    back: AIR.day,
    ground: '#e9eff6',
    zenith: '#d3e0ec',
    cloud: '#ffffff',
    key: [1.04, 1, 0.95],
    sky: 0.9,
    tint: [0.95, 0.99, 1.06],
    fall: 0,
    lamp: { turn: -48, up: 46 },
  },
  {
    back: '#8496b0',
    ground: '#8b9bb1',
    zenith: '#71849d',
    cloud: '#a3b1c4',
    key: [0.84, 0.85, 0.88],
    sky: 0.74,
    tint: [0.96, 0.99, 1.06],
    fall: 0.18,
    lamp: { turn: 3, up: 50 },
  },
  {
    back: AIR.night,
    ground: '#2b3747',
    zenith: '#111823',
    cloud: '#4a586c',
    key: [0.72, 0.75, 0.82],
    sky: 0.56,
    tint: [0.96, 0.99, 1.06],
    fall: 0.35,
    lamp: { turn: 54, up: 42 },
  },
];

const DAY: readonly Partial<Air>[] = [
  { ground: '#cbd9e7', fall: 0 },
  { ground: '#6b7d96', fall: 0 },
  { ground: '#1d2838', fall: 0 },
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
  haze: number,
): Theme => ({
  ...lightTheme,
  ...air,
  sheen: 0.012,
  haze,
  front: 1.6,
  rim: 0.2 * darkness,
  paints: paintsAt(darkness),
  colours: {
    ...lightTheme.colours,
    frame: cloud,
  },
});

const darknessOf = (i: number) => HOURS[i] ?? 0;

const studios = STUDIO.map((air, i) => themeOf(air, darknessOf(i), 0));
const days = STUDIO.map((air, i) =>
  themeOf({ ...air, ...DAY[i] }, darknessOf(i), HAZE),
);

const hourOf = (themes: readonly Theme[], night: number): Theme => {
  const i = Math.max(0, HOURS.findIndex((hour) => night <= hour) - 1);
  const [from = lightTheme, to = from] = themes.slice(i, i + 2);
  const [start = 0, end = 1] = HOURS.slice(i, i + 2);
  return between(from, to, (night - start) / (end - start));
};

export const lightAt = (night: number, outside: number) =>
  between(hourOf(studios, night), hourOf(days, night), outside);
