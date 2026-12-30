import { type Colours, coloursFor } from './colours.ts';

type Rgb = readonly [number, number, number];

export interface Sun {
  readonly turn: number;
  readonly up: number;
  readonly wide: number;
  readonly colour: string;
}

export interface Theme {
  readonly name: string;
  readonly back: string;
  readonly ground: string;
  readonly colours: Colours;
  readonly key: Rgb;
  readonly sky: number;
  readonly tint: Rgb;
  readonly front: number;
  readonly fall: number;
  readonly rim: number;
  readonly sheen: number;
  readonly water: number;
  readonly haze: number;
  readonly lamp?: { readonly turn: number; readonly up: number };
  readonly zenith?: string;
  readonly sun?: Sun;
  readonly paints?: Readonly<Record<string, string>>;
}

export const lightTheme: Theme = {
  name: 'Light',
  back: '#fdfdfd',
  ground: '#f5f5f5',
  colours: coloursFor('light'),
  key: [0.84, 0.8, 0.752],
  sky: 1,
  tint: [0.985, 0.99, 1.005],
  front: 3.4,
  fall: 0.16,
  rim: 0.16,
  sheen: 0.05,
  water: 0,
  haze: 0,
};

export const darkTheme: Theme = {
  name: 'Dark',
  back: '#09090a',
  ground: '#0f0f10',
  colours: coloursFor('dark'),
  key: [0.84, 0.83, 0.82],
  sky: 1,
  tint: [0.985, 0.99, 1.005],
  front: 3.4,
  fall: 0.4,
  rim: 0,
  sheen: 0.012,
  water: 0,
  haze: 0,
};
