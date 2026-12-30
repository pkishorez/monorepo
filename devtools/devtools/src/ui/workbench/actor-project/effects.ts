import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { routes } from '../../routes.js';
import { RemoveProject } from '../replica/index.js';

export const removeThenLeave = Command.make('removeThenLeave', {
  args: RemoveProject.args,
  run: (removed) =>
    Effect.gen(function* () {
      yield* RemoveProject.effect.run(removed);
      yield* Navigation.use((navigation) => navigation.replace(routes.Home()));
    }).pipe(
      Effect.catch(({ message }) =>
        Effect.succeed({ _tag: 'Refused' as const, message }),
      ),
    ),
});
