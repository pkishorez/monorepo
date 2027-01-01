import type { Topic } from '../../../../../../shared/big-picture/index.ts';
import { transaction } from './transaction/index.ts';
import { OperationsFilm } from './film.tsx';

export const operations: Topic = {
  name: 'Operations',
  colour: 'clay',
  film: OperationsFilm,
  inside: [
    'You [insert] a task, and give only what the schema asks for.',
    'std-toolkit checks it, and makes the keys for [every index|keys].',
    'Then you can [query] any access pattern, or [get] a single task.',
    'When you [update] a task, its keys are made again. Move it to [Friday|friday], and in the index it is [with the others for Friday|moved].',
    'So once an index is defined, you never have to [think about it|settled] again.',
    'And when you do not need a task any more, you [delete] it.',
  ],
  open: 'But sometimes, two changes belong together. That is a [transaction].',
  topics: [transaction],
};
