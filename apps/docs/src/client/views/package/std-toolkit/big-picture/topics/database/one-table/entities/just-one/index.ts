import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { JustOneFilm } from './film.tsx';

export const justOne: Topic = {
  name: 'Just one',
  colour: 'honey',
  film: JustOneFilm,
  inside: [
    'Some things exist only [once], like your settings.',
    'So there is nothing to look up. You just [ask] for it.',
  ],
  back: 'But most things are not like that.',
};
