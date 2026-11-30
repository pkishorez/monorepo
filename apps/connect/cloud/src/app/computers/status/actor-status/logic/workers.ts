import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ComputerApi } from '@kestack/connect/computer';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { LIST_EVERY, targetOf } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import { computerOf, targetKey, type StatusShape } from './shared/index.ts';

export const workers: WorkersOf<typeof StatusShape> = {
  account: {
    run: (self) =>
      Effect.flatMap(Account, ({ state }) =>
        Stream.runForEach(state, (account) =>
          self.send({ _tag: 'AccountRead', account }),
        ),
      ),
  },
  live: {
    each: targetKey,
    run: (self) =>
      Effect.gen(function* () {
        const data = yield* self.get;
        const { model } = data;
        const found = computerOf(data);
        const target = found === null ? null : targetOf(found);
        if (target === null) return;
        const reach = yield* Reach;
        const protocol = yield* Layer.build(reach.computer(target));
        const computer = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        const statuses = Stream.runForEach(computer.Statuses(), (all) =>
          self.send({
            _tag: 'Heard',
            status: all[model.plugin]?.[model.instance] ?? null,
          }),
        );
        const log = computer
          .Log({ plugin: model.plugin, name: model.instance })
          .pipe(
            Effect.flatMap((lines) => self.send({ _tag: 'LogRead', lines })),
            Effect.catchTag('NoSuchInstance', () =>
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
