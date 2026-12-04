import { Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import { HabitArgs } from './shared/index.ts';

export const rename = Command.make('rename', {
  args: HabitArgs,
  run: ({ id, name }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(HabitsPlugin);
      const renamed = yield* Effect.exit(api.Rename({ id, name }));
      if (Exit.isFailure(renamed)) {
        const host = yield* ConnectUiHost;
        yield* host.toast('Could not rename the habit. Try again.', 'error');
      }
      return { _tag: 'RenameEnded' as const, id };
    }),
});

export const remove = Command.make('remove', {
  args: HabitArgs,
  run: ({ id, name }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(HabitsPlugin);
      const removed = yield* Effect.exit(api.Remove({ id }));
      if (Exit.isFailure(removed)) {
        const host = yield* ConnectUiHost;
        yield* host.toast(`Could not delete “${name}”. Try again.`, 'error');
      }
    }),
});
