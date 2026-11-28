import { Clock, Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { WorkersOf } from '@kestack/kabuki/types';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { ComputerApi } from '@kestack/connect/computer';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import {
  accountOf,
  LIST_EVERY,
  rowOf,
  targetOf,
} from '../../../../logic/shared/index.ts';
import { targetKey, type StatusShape } from './shared/index.ts';

const reasonOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : String(error);

export const workers: WorkersOf<typeof StatusShape> = {
  account: {
    run: (self) =>
      Effect.flatMap(CurrentAccount, ({ state }) =>
        Stream.runForEach(state, (current) =>
          self.send({ _tag: 'AccountChanged', account: accountOf(current) }),
        ),
      ),
  },
  list: {
    each: ({ model }) => (model.account === null ? [] : [model.account]),
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const cloud = yield* Cloud;
        const found = (yield* cloud.List()).find(
          ({ id }) => id === model.computer,
        );
        const enabled =
          found === undefined
            ? null
            : ((yield* cloud.Plugins({ id: found.id })).find(
                ({ name }) => name === model.plugin,
              )?.enabled ?? null);
        yield* self.send({
          _tag: 'Listed',
          row: found === undefined ? null : rowOf(found),
          enabled,
          at: yield* Clock.currentTimeMillis,
        });
      }).pipe(
        Effect.catch((error) =>
          self.send({ _tag: 'ListFailed', reason: reasonOf(error) }),
        ),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
  live: {
    each: targetKey,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const target = model.row === null ? null : targetOf(model.row);
        if (target === null) return;
        const reach = yield* Reach;
        const protocol = yield* Layer.build(reach.computer(target));
        const computer = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        const statuses = Stream.runForEach(computer.Statuses(), (all) =>
          self.send({ _tag: 'Heard', status: all[model.plugin] ?? null }),
        );
        const log = computer.Log({ plugin: model.plugin }).pipe(
          Effect.flatMap((lines) => self.send({ _tag: 'LogRead', lines })),
          Effect.catchTag('NoSuchPlugin', () =>
            self.send({ _tag: 'LogRead', lines: [] }),
          ),
          Effect.andThen(Effect.sleep(LIST_EVERY)),
          Effect.forever,
        );
        yield* Effect.all([statuses, log], { concurrency: 2 });
      }).pipe(
        Effect.scoped,
        Effect.catch(() => Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
};
