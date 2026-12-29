import { type Film, type Score, writeScore } from '@kestack/film-toolkit';
import { BASICS, DEMOS, LAUNCHES } from './index.ts';
import recordings from './voice.json';

interface Kept {
  readonly name: string;
  readonly score: Score;
  readonly code: string;
}

const codes = import.meta.glob<string>('./**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const keep = ([name, film]: [string, Film]): Kept => ({
  name,
  score: writeScore(film, { recordings }),
  code:
    codes[`./${name}.ts`] ??
    codes[`./demos/${name}.ts`] ??
    codes[`./launch/${name}.ts`] ??
    codes[`./launch/${name}/film.ts`] ??
    '',
});

/** The films as the app lists them, group by group. */
export const shelves = [
  { title: 'Launch films', films: Object.entries(LAUNCHES).map(keep) },
  { title: 'Building blocks', films: Object.entries(BASICS).map(keep) },
  { title: 'Demos', films: Object.entries(DEMOS).map(keep) },
] as const;

export const firstFilm = 'blocks';

export const keptFilm = (name: string): Kept => {
  const kept = shelves
    .flatMap(({ films }) => films)
    .find((one) => one.name === name);
  if (!kept) throw new Error(`No film is called "${name}"`);
  return kept;
};
