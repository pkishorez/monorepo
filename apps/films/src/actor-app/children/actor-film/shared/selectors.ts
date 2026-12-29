import { LAUNCHES } from '../../../../../films/index.ts';
import { keptFilm } from '../../../../../films/library.ts';

export const NEEDS_CHROME =
  'It holds a real web page, which only Chrome 157 and later can draw live.';

export const screenElement = (film: string) => `film-${film}`;

export const videoFile = (film: string, scheme: 'light' | 'dark') =>
  `/films/${film}-${film in LAUNCHES ? 'light' : scheme}.mp4`;

export const clockText = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

export const chapterAt = (film: string, t: number) =>
  keptFilm(film).score.chapters.findLast(({ start }) => start <= t);

interface Bar {
  readonly label: string;
  readonly start: number;
  readonly end: number;
}

export interface Lane {
  readonly who: string;
  readonly bars: readonly Bar[];
}

export const lanes = (film: string): readonly Lane[] => {
  const { actions } = keptFilm(film).score;
  const who = [...new Set(actions.map((action) => action.who))];
  return who.map((name) => ({
    who: name,
    bars: actions
      .filter((action) => action.who === name)
      .map(({ what, start, end }) => ({ label: what, start, end })),
  }));
};
