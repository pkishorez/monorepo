import { Track } from './track.ts';

type Rgba = readonly [number, number, number, number];
type Shade = readonly [day: Rgba, night: Rgba];

const rgba = (hex: string, alpha: number): Rgba => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
  alpha,
];

const shade = (day: string, night: string, alpha = 1): Shade => [
  rgba(day, alpha),
  rgba(night, alpha),
];

const COLOURS = {
  hot: shade('#f39a63', '#e88a52'),
  calm: shade('#f7f4ef', '#211c18'),
  ground: shade('#e9eff5', '#1a1613'),
  paper: shade('#fbf9f5', '#1d1815'),
  sage: shade('#dcebd5', '#22301e'),
  warm: shade('#fde5d9', '#3b2419'),
  amber: shade('#f7e8c8', '#362b15'),
  rose: shade('#fbe4e7', '#371b20'),
  stop: shade('#b01f35', '#c23348'),
  green: shade('#3c6a2c', '#a9d39b'),
  strong: shade('#2b211f', '#fff8f1'),
  onStrong: shade('#ffffff', '#2b211f'),
  none: shade('#ffffff', '#ffffff', 0),
  card: shade('#ffffff', '#2b2521'),
  inner: shade('#f1f4f7', '#352e29'),
  hair: shade('#dfe5ea', '#463d37'),
  ink: shade('#2b211f', '#fdf7f0'),
  quiet: shade('#6b5a52', '#bdb3ab'),
  accent: shade('#a63a10', '#ff9e70'),
  user: shade('#f07f4a', '#e87a45'),
  userSoft: shade('#fde5d9', '#54301f'),
  otherSoft: shade('#f7e8c8', '#4c3d1d'),
  order: shade('#93c282', '#8bb97b'),
  orderSoft: shade('#e1f0db', '#2f3f29'),
  address: shade('#f5bb6b', '#efb163'),
  bad: shade('#b01f35', '#ff8496'),
  badSoft: shade('#fbe4e7', '#4a2229'),
  grey: shade('#cbd2d8', '#8f877f'),
  white: shade('#ffffff', '#f5eee6'),
  dark: shade('#2a1610', '#2a1610'),
  notch: shade('#2a1610', '#2a1610', 0.13),
};

export type Colour = keyof typeof COLOURS;

export const shadeNamed = (name: Colour): Shade => COLOURS[name];

const mixed = (from: Rgba, to: Rgba, share: number): Rgba => {
  const alpha = from[3] + (to[3] - from[3]) * share;
  const channel = (i: 0 | 1 | 2) =>
    alpha < 0.001
      ? to[i]
      : (from[i] * from[3] * (1 - share) + to[i] * to[3] * share) / alpha;
  return [channel(0), channel(1), channel(2), alpha];
};

export const shadeTrack = (name: Colour) =>
  new Track<Shade>(
    COLOURS[name],
    (from, to, share) => [
      mixed(from[0], to[0], share),
      mixed(from[1], to[1], share),
    ],
    (a, b) => a === b,
  );

export const cssColour = ([day, atNight]: Shade, night: number) => {
  const [red, green, blue, alpha] = mixed(day, atNight, night);
  return `rgba(${Math.round(red)},${Math.round(green)},${Math.round(blue)},${alpha.toFixed(3)})`;
};
