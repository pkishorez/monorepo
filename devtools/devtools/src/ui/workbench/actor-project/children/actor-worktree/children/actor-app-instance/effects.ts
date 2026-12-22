import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { routes } from '../../../../../../routes.js';
import { ChangeInstances } from '../../../../../replica/index.js';

export const changeThenLeave = Command.make('changeThenLeave', {
  args: Schema.Struct({
    change: ChangeInstances.args,
    project: Schema.String,
    worktree: Schema.String,
    instance: Schema.NullOr(Schema.String),
  }),
  run: ({ change, project, worktree, instance }) =>
    ChangeInstances.effect.run(change).pipe(
      Effect.andThen(
        Navigation.use((navigation) =>
          navigation.replace(
            instance === null
              ? routes.Workbench.Worktree({ project, worktree })
              : routes.Workbench.Worktree.Instance({
                  project,
                  worktree,
                  instance,
                }),
          ),
        ),
      ),
      Effect.ignore,
    ),
});
