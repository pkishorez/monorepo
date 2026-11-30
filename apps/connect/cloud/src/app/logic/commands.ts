import { Duration, Effect, Layer, Schema } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Command } from '@kestack/kabuki';
import { ComputerApi } from '@kestack/connect/computer';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { Reach } from '../../services/reach/contract/index.ts';
import { InstanceChange, keyOf, reasonOf } from './shared/index.ts';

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

const asked = (id: string, change: InstanceChange) =>
  Effect.gen(function* () {
    const cloud = yield* Cloud;
    const at = { id, plugin: change.plugin, name: change.name };
    switch (change._tag) {
      case 'Add':
        return yield* cloud.AddInstance({ ...at, runner: change.runner });
      case 'Stop':
        return yield* cloud.StopInstance(at);
      case 'Start':
        return yield* cloud.StartInstance(at);
      case 'Delete':
        return yield* cloud.DeleteInstance(at);
    }
  });

export const change = Command.make('change', {
  args: Schema.Struct({
    computer: Schema.String,
    change: InstanceChange,
    target: Schema.NullOr(Target),
  }),
  run: ({ computer, change, target }) =>
    Effect.gen(function* () {
      yield* asked(computer, change);
      if (target !== null) yield* reportNow(target);
      return {
        _tag: 'ChangeSettled' as const,
        computer,
        key: keyOf(change),
      };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'ChangeFailed' as const,
          computer,
          key: keyOf(change),
          reason: reasonOf(error),
        }),
      ),
    ),
});
