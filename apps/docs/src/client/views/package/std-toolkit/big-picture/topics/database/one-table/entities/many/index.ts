import type { Topic } from '../../../../../../../../shared/big-picture/index.ts';
import { ManyFilm } from './film.tsx';

export const many: Topic = {
  name: 'Many',
  colour: 'clay',
  film: ManyFilm,
  inside: [
    'Most things come in [many], and keep [growing], like tasks.',
    'Each one has its own [id], so you can always tell them apart.',
  ],
};
