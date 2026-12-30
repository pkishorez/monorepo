import type { Film, Theme } from '@kestack/film-toolkit';

export interface Tap {
  readonly x: number;
  readonly y: number;
  readonly at: number;
}

export interface Now {
  clock: number;
  night: number;
  arrival: number;
  bounced: number;
  taps: readonly Tap[];
}

export type Shape = 'wide' | 'tall';

export interface Story {
  readonly film: (now: Now, shape: Shape) => Film;
  readonly light: (t: number, night: number) => Theme;
}
