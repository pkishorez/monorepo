import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Projects } from '../../../services/projects/contract/index.js';
import type { HomeShape } from './shared/index.js';

export const workers: WorkersOf<typeof HomeShape> = {
  list: {
    run: (self) =>
      Effect.flatMap(Projects, (projects) => projects.recent).pipe(
        Effect.flatMap((recent) => self.send({ _tag: 'Listed', recent })),
      ),
  },
};
