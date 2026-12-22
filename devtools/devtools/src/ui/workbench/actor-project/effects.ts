import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import { RemoveProject } from '../replica/index.js';

export const removeThenLeave = Command.make('removeThenLeave', {
  args: RemoveProject.args,
  run: (removed) =>
    RemoveProject.effect
      .run(removed)
      .pipe(
        Effect.andThen(
          Navigation.use((navigation) => navigation.replace(routes.Home())),
        ),
        Effect.ignore,
      ),
});
