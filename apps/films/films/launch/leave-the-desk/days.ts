import { lightTheme, type Theme } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { clamp, smooth } from '../kit.ts';

/** What the light is like at one time of a day. */
interface Look {
  readonly key: readonly [number, number, number];
  readonly tint: readonly [number, number, number];
  readonly back: string;
  /** Colour high in the sky: that of the day, and that of the night. */
  readonly high: readonly [day: number, night: number];
  readonly water: string;
  readonly haze: number;
  /** Where the sun stands: round the house, and how high. */
  readonly sun: readonly [turn: number, up: number];
  /** How many lamps are lit, from 0 to 1. */
  readonly lamps: number;
}

// prettier-ignore
export const LOOKS = {
  dawn: { key: [2.6, 1.35, 0.7], tint: [0.78, 0.58, 0.52], back: '#f7b98c', high: [0.45, 0.1], water: '#5b9d95', haze: 0.009, sun: [124, 13], lamps: 0.3 },
  day: { key: [2.3, 1.85, 1.3], tint: [0.95, 0.88, 0.8], back: '#f1e3cb', high: [0.12, 0], water: '#6d9a98', haze: 0.009, sun: [172, 34], lamps: 0 },
  dusk: { key: [2.9, 1.0, 0.36], tint: [0.68, 0.46, 0.42], back: '#f08a55', high: [0, 0.5], water: '#5f7d7c', haze: 0.009, sun: [230, 12], lamps: 0.45 },
  night: { key: [0, 0, 0], tint: [0.14, 0.19, 0.24], back: '#24505c', high: [0, 0.8], water: '#123640', haze: 0.009, sun: [238, 8], lamps: 1 },
  evening: { key: [0, 0, 0], tint: [0.3, 0.27, 0.33], back: '#d9805c', high: [0, 0.85], water: '#2f6470', haze: 0.009, sun: [238, 8], lamps: 0.8 },
  sunrise: { key: [0.95, 0.62, 0.4], tint: [0.68, 0.63, 0.64], back: '#f3d0ab', high: [0.1, 0], water: '#85a19c', haze: 0.009, sun: [-66, 13], lamps: 0.2 },
  morning: { key: [1.02, 0.9, 0.72], tint: [0.76, 0.78, 0.78], back: '#f1e3cb', high: [0.12, 0], water: '#6a9c99', haze: 0.008, sun: [-55, 28], lamps: 0 },
  tunnel: { key: [0.03, 0.03, 0.03], tint: [0.1, 0.15, 0.16], back: '#17383d', high: [0, 0.5], water: '#0d2a2e', haze: 0.008, sun: [-58, 26], lamps: 0.25 },
  golden: { key: [1.35, 0.78, 0.4], tint: [0.64, 0.56, 0.55], back: '#f5c78f', high: [0.1, 0], water: '#8f9c8c', haze: 0.009, sun: [-66, 16], lamps: 0.1 },
  blue: { key: [0.1, 0.05, 0.05], tint: [0.36, 0.35, 0.43], back: '#e39c7a', high: [0, 1], water: '#3f5a6c', haze: 0.006, sun: [-74, 8], lamps: 1 },
} satisfies Record<string, Look>;

export interface Hour {
  readonly at: number;
  readonly look: keyof typeof LOOKS;
  /** The sun may stand somewhere else than the look says. */
  readonly sun?: readonly [number, number];
}

const colour = (a: string, b: string, u: number) =>
  `#${new THREE.Color(a).lerp(new THREE.Color(b), u).getHexString()}`;

/** The light of the whole film, from one hour to the next. */
export const days = (hours: readonly Hour[]) => {
  const now = (t: number) => {
    const next = hours.findIndex(({ at }) => at > t);
    const b = hours.at(next)!;
    const a = next > 0 ? hours[next - 1]! : b;
    const u = a === b ? 0 : smooth((t - a.at) / (b.at - a.at));
    const [from, to]: readonly [Look, Look] = [LOOKS[a.look], LOOKS[b.look]];
    const mix = (x: number, y: number) => x + (y - x) * u;
    const three = (x: Look['key'], y: Look['key']) =>
      [mix(x[0], y[0]), mix(x[1], y[1]), mix(x[2], y[2])] as const;
    const [one, two] = [a.sun ?? from.sun, b.sun ?? to.sun];
    return {
      key: three(from.key, to.key),
      tint: three(from.tint, to.tint),
      back: colour(from.back, to.back, u),
      high: [
        mix(from.high[0], to.high[0]),
        mix(from.high[1], to.high[1]),
      ] as const,
      ground: colour(from.water, to.water, u),
      haze: mix(from.haze, to.haze),
      lamp: { turn: mix(one[0], two[0]), up: mix(one[1], two[1]) },
      lamps: clamp(mix(from.lamps, to.lamps)),
    };
  };
  return {
    lamps: (t: number) => now(t).lamps,
    high: (t: number) => now(t).high,
    daylight: (t: number, theme: Theme): Theme => {
      const { lamps: _, high: __, ...light } = now(t);
      return { ...theme, ...light };
    },
  };
};

export type Days = ReturnType<typeof days>;

/** The colours of this film, whatever theme the viewer has. */
export const miniature = (): Theme => ({
  ...lightTheme,
  fall: 0,
  rim: 0.06,
  sheen: 0.03,
  water: 0.8,
  colours: {
    ...lightTheme.colours,
    clay: '#efe0c4',
    sheet: '#f1e8d8',
    frame: '#d5cbbb',
    paper: '#fbf3e4',
    grey: '#a89f92',
    dark: '#19191b',
    ink: '#fbf3e4',
  },
});
