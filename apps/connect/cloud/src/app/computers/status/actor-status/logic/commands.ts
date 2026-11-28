import { Duration, Effect, Layer, Schema } from 'effect';
import { RpcClient, type RpcClientError } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import { ComputerApi } from '@kestack/connect/computer';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

const Target = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  key: Schema.String,
});

const onComputer = <A, E>(
  target: typeof Target.Type,
  call: (
    computer: RpcClient.FromGroup<
      typeof ComputerApi,
      RpcClientError.RpcClientError
    >,
  ) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    const reach = yield* Reach;
    const protocol = yield* Layer.build(reach.computer(target));
    const computer = yield* RpcClient.make(ComputerApi).pipe(
      Effect.provideContext(protocol),
    );
    return yield* call(computer);
  }).pipe(Effect.scoped, Effect.timeout(Duration.seconds(10)));

const settle = <E, R>(effect: Effect.Effect<unknown, E, R>) =>
  effect.pipe(
    Effect.as({ _tag: 'Settled' as const }),
    Effect.catch((error) =>
      Effect.succeed({ _tag: 'Failed' as const, reason: reasonOf(error) }),
    ),
  );

export const restart = Command.make('restart', {
  args: Schema.Struct({ target: Target, plugin: Schema.String }),
  run: ({ target, plugin }) =>
    settle(onComputer(target, (computer) => computer.Restart({ plugin }))),
});

export const toggle = Command.make('toggle', {
  args: Schema.Struct({
    computer: Schema.String,
    plugin: Schema.String,
    enabled: Schema.Boolean,
    target: Schema.NullOr(Target),
  }),
  run: ({ computer, plugin, enabled, target }) =>
    settle(
      Effect.gen(function* () {
        const cloud = yield* Cloud;
        const choice = { id: computer, plugin };
        yield* enabled
          ? cloud.EnablePlugin(choice)
          : cloud.DisablePlugin(choice);
        if (target !== null)
          yield* Effect.ignore(onComputer(target, (each) => each.ReportNow()));
      }),
    ),
});
