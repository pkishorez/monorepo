import { between, lightTheme, type Theme } from '@kestack/film-toolkit';
import { AIR, AT_NIGHT } from './palette.ts';

type Air = Pick<
  Theme,
  'back' | 'ground' | 'zenith' | 'key' | 'sky' | 'tint' | 'fall' | 'lamp'
> & { readonly cloud: string };

const HAZE = 0.016;

const DAY: Air = {
  back: AIR.day,
  ground: '#e9eff6',
  zenith: '#d3e0ec',
  cloud: '#ffffff',
  key: [1.04, 1, 0.95],
  sky: 0.9,
  tint: [0.95, 0.99, 1.06],
  fall: 0,
  lamp: { turn: -48, up: 46 },
};
const NIGHT: Air = {
  back: AIR.night,
  ground: '#2b3747',
  zenith: '#111823',
  cloud: '#4a586c',
  key: [0.72, 0.75, 0.82],
  sky: 0.56,
  tint: [0.96, 0.99, 1.06],
  fall: 0.35,
  lamp: { turn: 54, up: 42 },
};

const themeOf = (
  { cloud, ...air }: Air,
  isNight: boolean,
  haze: number,
): Theme => ({
  ...lightTheme,
  ...air,
  sheen: 0.012,
  haze,
  front: 1.6,
  rim: isNight ? 0.2 : 0,
  paints: Object.fromEntries(
    Object.entries(AT_NIGHT).map(([day, night]) => [
      day,
      isNight ? night : day,
    ]),
  ),
  colours: {
    ...lightTheme.colours,
    frame: cloud,
  },
});

const pair = (outside: readonly [Partial<Air>, Partial<Air>], haze: number) =>
  [
    themeOf({ ...DAY, ...outside[0] }, false, haze),
    themeOf({ ...NIGHT, ...outside[1] }, true, haze),
  ] as const;

const studio = pair([{}, {}], 0);
const city = pair(
  [
    { ground: '#cbd9e7', fall: 0 },
    { ground: '#1d2838', fall: 0 },
  ],
  HAZE,
);

export const lightAt = (night: number, outside: number) =>
  between(between(...studio, night), between(...city, night), outside);
