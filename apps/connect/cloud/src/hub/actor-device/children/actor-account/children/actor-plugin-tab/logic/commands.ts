import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Doors } from '../../../../../../services/doors/contract/index.ts';

export const rememberDoor = Command.make('rememberDoor', {
  args: Schema.Struct({ plugin: Schema.String, account: Schema.String }),
  run: ({ plugin, account }) =>
    Effect.flatMap(Doors, (doors) => doors.opened(plugin, account)),
});

export const reload = Command.make('reload', {
  args: Schema.Struct({
    plugin: Schema.String,
    account: Schema.String,
    computers: Schema.Array(Schema.String),
  }),
  run: ({ plugin, account, computers }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const refusals = yield* Effect.forEach(
        computers,
        (computer) =>
          cloud.change(account, { _tag: 'Reload', computer, plugin }).pipe(
            Effect.as(null),
            Effect.catch(({ reason }) => Effect.succeed(reason)),
          ),
        { concurrency: 'unbounded' },
      );
      const refused = [...new Set(refusals.filter((each) => each !== null))];
      return {
        _tag: 'ReloadEnded' as const,
        refused: refused.length === 0 ? null : refused.join(' '),
      };
    }),
});
