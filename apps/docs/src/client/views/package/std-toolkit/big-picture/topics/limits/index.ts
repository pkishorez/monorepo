import type { Topic } from '../../../../../shared/big-picture/index.ts';
import { LimitsFilm } from './film.tsx';

export const limits: Topic = {
  name: 'Limits',
  colour: 'stone',
  film: LimitsFilm,
  inside: [
    'There are no [foreign keys|foreign], so the database does not check that the project of a task exists.',
    'You can [check] it yourself, in a transaction.',
    'There are no [joins], so your app puts things [together].',
    'And it is not made for [analytics], like adding up millions of rows.',
    'It is made for [apps], with many small reads and writes, and it is a good base for [sync].',
  ],
};
