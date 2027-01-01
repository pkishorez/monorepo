import type { Topic } from '../../../../../../../shared/big-picture/index.ts';
import { SingleEntityFilm } from './film.tsx';

export const singleEntity: Topic = {
  name: 'Single entity',
  colour: 'sand',
  film: SingleEntityFilm,
  inside: [
    'Your app has its settings only once.',
    'They have a [schema] too, so they are checked, just like a task.',
    'But there is only one of them, so there is [nothing to search for|none]. They need no id, and no access patterns.',
    'Instead, you say what they are [at the start|start].',
    'Then you can [get] them, [set] them, [update] them, or [reset] them to that start.',
  ],
  back: 'The table and its entities are ready. Now you work with them, with [operations].',
};
