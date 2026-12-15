import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';

import { Projects } from '../../../../services/projects/contract/index.js';

export const remove = Command.make('ProjectList.Remove', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(Projects, (projects) => projects.removeProject({ id })).pipe(
      Effect.as({ _tag: 'Forgotten' as const }),
      Effect.catch(({ message: problem }) =>
        Effect.succeed({ _tag: 'RemoveRefused' as const, id, problem }),
      ),
    ),
});

export const restore = Command.make('ProjectList.Restore', {
  args: Schema.Struct({
    id: Schema.String,
    path: Schema.String,
    addedAt: Schema.Number,
  }),
  run: ({ id, path, addedAt }) =>
    Effect.flatMap(Projects, (projects) =>
      projects.addProject({ path, was: { id, addedAt } }),
    ).pipe(
      Effect.as({ _tag: 'Restored' as const }),
      Effect.catch(({ message: problem }) =>
        Effect.succeed({ _tag: 'RemoveRefused' as const, id, problem }),
      ),
    ),
});
