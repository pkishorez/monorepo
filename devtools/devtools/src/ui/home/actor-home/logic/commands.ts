import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Projects } from '../../../services/projects/contract/index.js';

export const open = Command.make('open', {
  args: Schema.Struct({ path: Schema.String }),
  run: ({ path }) =>
    Effect.flatMap(Projects, (projects) => projects.open(path)).pipe(
      Effect.map((project) => ({
        _tag: 'Opened' as const,
        path: project.path,
      })),
      Effect.catch(({ message }) =>
        Effect.succeed({ _tag: 'Refused' as const, message }),
      ),
    ),
});
