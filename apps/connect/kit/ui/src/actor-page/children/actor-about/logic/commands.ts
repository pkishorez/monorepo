import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Here } from '../../../../services/here/contract/index.js';
import { Host } from '../../../../services/host/contract/index.js';

export const keep = Command.make('keep', {
  args: Schema.Struct({}),
  run: () =>
    Effect.gen(function* () {
      const here = yield* Here;
      return {
        _tag: 'KeepAnswered' as const,
        granted: yield* here.persist,
      };
    }),
});

export const clear = Command.make('clear', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Here, (here) => here.clear),
});

export const checkForUpdate = Command.make('checkForUpdate', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Host, (host) => Effect.ignore(host.checkForUpdate)),
});

export const updateNow = Command.make('updateNow', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Host, (host) => Effect.ignore(host.updateNow)),
});
