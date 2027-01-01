import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { ImplicitFilm } from './film.tsx';

export const implicit: Topic = {
  name: 'Implicit',
  colour: 'leaf',
  film: ImplicitFilm,
  inside: [
    'Say every task now needs one more thing: [who] does it. An old row can not say that, so it does [not fit|fails].',
    'You do not edit the schema that you shipped. You add a new [version] of it.',
    'And you say [how] to get from the old one to the new one. Here, nobody does the task yet.',
    'The old rows [stay] as they are.',
    'When you [read] one, it takes that step, and comes out in the new [shape].',
    'And when you save it again, it is saved as [version two|two].',
  ],
  back: 'But what if one old row must become [two rows|explicit]?',
};
