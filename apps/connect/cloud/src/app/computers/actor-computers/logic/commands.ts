import { Duration, Effect, Layer, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import { ComputerApi } from '@kestack/connect/computer';
import { Cloud } from '../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

const Target = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  key: Schema.String,
});

const reportNow = (target: typeof Target.Type) =>
  Effect.gen(function* () {
    const reach = yield* Reach;
    const protocol = yield* Layer.build(reach.computer(target));
    const computer = yield* RpcClient.make(ComputerApi).pipe(
      Effect.provideContext(protocol),
    );
    yield* computer.ReportNow();
  }).pipe(Effect.scoped, Effect.timeout(Duration.seconds(5)), Effect.ignore);

export const toggle = Command.make('toggle', {
  args: Schema.Struct({
    computer: Schema.String,
    plugin: Schema.String,
    enabled: Schema.Boolean,
    target: Schema.NullOr(Target),
  }),
  run: ({ computer, plugin, enabled, target }) =>
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      const choice = { id: computer, plugin };
      yield* enabled ? cloud.EnablePlugin(choice) : cloud.DisablePlugin(choice);
      if (target !== null) yield* reportNow(target);
      return { _tag: 'ToggleSettled' as const, computer, plugin };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'ToggleFailed' as const,
          computer,
          plugin,
          reason: reasonOf(error),
        }),
      ),
    ),
});
