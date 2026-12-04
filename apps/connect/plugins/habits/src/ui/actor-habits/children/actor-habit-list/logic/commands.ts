import { Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import { AddArgs, cheerOf, MarkArgs } from './shared/index.ts';

export const add = Command.make('add', {
  args: AddArgs,
  run: ({ name }) =>
    Effect.gen(function* () {
      const api = yield* PluginUi.api(HabitsPlugin);
      const added = yield* Effect.exit(api.Add({ name }));
      if (Exit.isFailure(added)) {
        const host = yield* ConnectUiHost;
        yield* host.toast(`Could not add “${name}”. Try again.`, 'error');
      }
      return {
        _tag: 'AddEnded' as const,
        name,
        added: Exit.isSuccess(added),
      };
    }),
});

export const mark = Command.make('mark', {
  args: MarkArgs,
  run: (args) =>
    Effect.gen(function* () {
      const { id, day, done, name } = args;
      const api = yield* PluginUi.api(HabitsPlugin);
      const host = yield* ConnectUiHost;
      const marked = yield* Effect.exit(api.Mark({ id, day, done }));
      if (Exit.isFailure(marked)) {
        yield* host.toast(`Could not mark “${name}”. Try again.`, 'error');
        return { _tag: 'MarkEnded' as const, id, day, done, marked: false };
      }
      const cheer = cheerOf(args, marked.value.days);
      if (cheer !== null) yield* host.toast(cheer, 'success');
      return { _tag: 'MarkEnded' as const, id, day, done, marked: true };
    }),
});
