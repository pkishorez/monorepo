import { Duration, Effect, Layer, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import { ComputerApi } from '@kestack/connect/computer';
import {
  ChangeInstance,
  reasonOf,
  retrySaved,
} from '../../../logic/shared/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';
import { Action } from './shared/index.ts';

const Target = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  key: Schema.String,
});

const restarted = (
  target: typeof Target.Type,
  at: { readonly plugin: string; readonly name: string },
) =>
  Effect.gen(function* () {
    const reach = yield* Reach;
    const protocol = yield* Layer.build(reach.computer(target));
    const computer = yield* RpcClient.make(ComputerApi).pipe(
      Effect.provideContext(protocol),
    );
    yield* computer.Restart(at);
  }).pipe(Effect.scoped, Effect.timeout(Duration.seconds(10)));

type Needs =
  | Reach
  | (ReturnType<typeof ChangeInstance> extends Effect.Effect<any, any, infer R>
      ? R
      : never);

export const act = Command.make('act', {
  args: Schema.Struct({
    action: Action,
    account: Schema.String,
    computer: Schema.String,
    plugin: Schema.String,
    name: Schema.String,
    target: Schema.NullOr(Target),
  }),
  run: ({ action, account, computer, plugin, name, target }) =>
    Effect.suspend((): Effect.Effect<unknown, unknown, Needs> =>
      action === 'Restart'
        ? target === null
          ? Effect.fail('Unreachable')
          : restarted(target, { plugin, name })
        : ChangeInstance({
            account,
            computer,
            change: { _tag: action, plugin, name },
          }),
    ).pipe(
      Effect.as({ _tag: 'Settled' as const, action }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Failed' as const,
          action,
          reason: reasonOf(error),
        }),
      ),
    ),
});

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => retrySaved,
});
