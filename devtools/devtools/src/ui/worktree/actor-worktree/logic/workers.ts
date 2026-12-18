import { Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Projects } from '../../../services/projects/contract/index.js';
import type { WorktreeShape } from './shared/index.js';

export const workers: WorkersOf<typeof WorktreeShape> = {
  list: {
    each: ({ model }) => [`${model.round}\n${model.path}`],
    run: (self, key) =>
      Effect.flatMap(Projects, (projects) =>
        projects.worktrees(key.slice(key.indexOf('\n') + 1)),
      ).pipe(
        Effect.flatMap((worktrees) => self.send({ _tag: 'Listed', worktrees })),
        Effect.catch(({ message }) => self.send({ _tag: 'Unread', message })),
      ),
  },
  follow: {
    each: ({ props }) => (props === undefined ? [] : [props.path]),
    run: (self, path) => self.send({ _tag: 'Followed', path }),
  },
};
