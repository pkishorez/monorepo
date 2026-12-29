import { between, lightTheme, type Theme } from '@kestack/film-toolkit';

/** The model town, whatever theme the viewer has. */
const base: Theme = {
  ...lightTheme,
  fall: 0,
  rim: 0.05,
  sheen: 0.02,
  water: 0.7,
  haze: 0.009,
  back: '#efe3c9',
  zenith: '#e3d9c0',
  ground: '#7ba39a',
  key: [0.98, 0.83, 0.6],
  tint: [0.84, 0.84, 0.82],
  lamp: { turn: -48, up: 32 },
  colours: {
    ...lightTheme.colours,
    clay: '#efe2c9',
    sheet: '#eee5d5',
    frame: '#cfc6b8',
    paper: '#f6ead2',
    grey: '#9a9186',
    dark: '#19191b',
    ink: '#f8ecd4',
  },
};

export const LOOKS = {
  day: base,
  town: { ...base, haze: 0.014 },
  grey: { ...base, back: '#a9a79c', zenith: '#8b9291', ground: '#62807c', key: [0.12, 0.12, 0.12], tint: [0.62, 0.64, 0.66], lamp: { turn: 58, up: 16 } },
  golden: { ...base, haze: 0.014, back: '#f5dcbc', zenith: '#e2cbb4', ground: '#86a49c', key: [1.02, 0.7, 0.46], tint: [0.76, 0.72, 0.74], lamp: { turn: -58, up: 20 } },
  evening: { ...base, haze: 0.012, back: '#83a0a8', zenith: '#34505f', ground: '#4c6a6c', key: [0.1, 0.07, 0.06], tint: [0.42, 0.49, 0.58], lamp: { turn: -66, up: 12 } },
} as const satisfies Record<string, Theme>; // prettier-ignore

export interface Hour {
  readonly at: number;
  readonly look: keyof typeof LOOKS;
}

/** The light of the film: from one look to the next, as smooth as a day. */
export const lightAt = (hours: readonly Hour[], t: number): Theme => {
  const next = hours.findIndex(({ at }) => at > t);
  if (next <= 0) return LOOKS[hours.at(next)!.look];
  const [a, b] = [hours[next - 1]!, hours[next]!];
  const u = (t - a.at) / (b.at - a.at);
  return between(LOOKS[a.look], LOOKS[b.look], u * u * (3 - 2 * u));
};
