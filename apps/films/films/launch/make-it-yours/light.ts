import { between, lightTheme, type Theme } from '@kestack/film-toolkit';

const base: Theme = {
  ...lightTheme,
  fall: 0,
  rim: 0.04,
  sheen: 0.025,
  front: 3,
  haze: 0.02,
  lamp: { turn: -38, up: 36 },
  colours: {
    ...lightTheme.colours,
    grey: '#4a4542',
    frame: '#d5cfc4',
    sheet: '#ece6da',
    dark: '#19191b',
  },
};

/** The light at one time of the day, in the same colours as the town. */
const LOOKS = {
  dusk: {
    ...base, back: '#e8a878', zenith: '#4d5f70', ground: '#6f7a5c',
    key: [0.36, 0.27, 0.2], tint: [0.44, 0.39, 0.4],
  },
  night: {
    ...base, back: '#2b5560', zenith: '#0f2a36', ground: '#2c4038',
    key: [0.05, 0.06, 0.08], tint: [0.2, 0.2, 0.25],
  },
  dawn: {
    ...base, back: '#f0bd92', zenith: '#8da3a0', ground: '#8f9f74',
    key: [0.6, 0.42, 0.28], tint: [0.62, 0.56, 0.54],
  },
  morning: {
    ...base, back: '#f1e3cb', zenith: '#b9cbc4', ground: '#8f9f74',
    key: [1.05, 0.88, 0.66], tint: [0.8, 0.77, 0.74],
  },
} satisfies Record<string, Theme>; // prettier-ignore

/** The hours of the film, and what the light is at each. */
export type Day = readonly {
  readonly at: number;
  readonly look: keyof typeof LOOKS;
}[];
export const START = LOOKS.dusk;

export const lightAt = (day: Day, t: number): Theme => {
  const next = day.findIndex(({ at }) => at > t);
  const b = day.at(next);
  const a = next > 0 ? day[next - 1] : b;
  if (!a || !b) return START;
  const u = a === b ? 0 : (t - a.at) / (b.at - a.at);
  return between(LOOKS[a.look], LOOKS[b.look], u * u * (3 - 2 * u));
};
