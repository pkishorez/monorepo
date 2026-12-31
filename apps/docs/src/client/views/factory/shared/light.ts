import { between, lightTheme, type Theme } from '@kestack/film-toolkit';
import { AIR, AT_NIGHT, COLOURS, SPRING } from './palette.ts';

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

const [springDay, springNight] = pair(
  [
    {
      ground: '#e6e2d6',
      zenith: '#bfd8e8',
      key: [1.13, 1.02, 0.88],
      fall: 0,
    },
    { ground: '#2a3038', key: [0.86, 0.8, 0.76], fall: 0 },
  ],
  HAZE * 0.8,
);
const spring = [
  {
    ...springDay,
    paints: { ...springDay.paints, [COLOURS.flake]: SPRING.petal.day },
  },
  {
    ...springNight,
    paints: { ...springNight.paints, [COLOURS.flake]: SPRING.petal.night },
  },
] as const;

const lit = (night: number, outside: number, warm: number) =>
  between(
    between(between(...studio, night), between(...city, night), outside),
    between(...spring, night),
    warm,
  );

let kept = { night: -1, outside: -1, warm: -1, theme: studio[0] };

export const lightAt = (night: number, outside: number, warm: number) => {
  if (night !== kept.night || outside !== kept.outside || warm !== kept.warm)
    kept = { night, outside, warm, theme: lit(night, outside, warm) };
  return kept.theme;
};
