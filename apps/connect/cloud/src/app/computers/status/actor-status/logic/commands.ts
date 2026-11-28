import { Duration, Effect, Layer, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import { ComputerApi } from '@kestack/connect/computer';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { reasonOf } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

const Target = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  key: Schema.String,
});

export const restart = Command.make('restart', {
  args: Schema.Struct({ target: Target, plugin: Schema.String }),
  run: ({ target, plugin }) =>
    Effect.gen(function* () {
      const reach = yield* Reach;
      const protocol = yield* Layer.build(reach.computer(target));
      const computer = yield* RpcClient.make(ComputerApi).pipe(
        Effect.provideContext(protocol),
      );
      yield* computer.Restart({ plugin });
    }).pipe(
      Effect.scoped,
      Effect.timeout(Duration.seconds(10)),
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: reasonOf(error) }),
      ),
    ),
});

export const toggle = Command.make('toggle', {
  args: Schema.Struct({
    computer: Schema.String,
    plugin: Schema.String,
    enabled: Schema.Boolean,
  }),
  run: (choice) =>
    Effect.flatMap(Account, (account) => account.toggle(choice)).pipe(
      Effect.as({ _tag: 'Asked' as const }),
    ),
});
