import type { Film, Theme } from '@kestack/film-toolkit';

export interface Now {
  clock: number;
  night: number;
  arrival: number;
  bounced: number;
}

export type Shape = 'wide' | 'tall';

export interface Story {
  readonly film: (now: Now, shape: Shape) => Film;
  readonly light: (t: number, night: number) => Theme;
}
