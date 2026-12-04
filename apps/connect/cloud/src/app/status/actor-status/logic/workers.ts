import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ComputerApi } from '@kestack/connect/computer';
import { Account } from '../../../capabilities/account/contract/index.ts';
import { LIST_EVERY, SaveLog, SavedLogs } from '../../../logic/shared/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';
import {
  liveKey,
  logArgsOf,
  type StatusShape,
  targetOf,
} from './shared/index.ts';

export const workers: WorkersOf<typeof StatusShape> = {
  account: {
    run: (self) =>
      Effect.flatMap(Account, ({ saved }) =>
        Stream.runForEach(
          saved.pipe(
            Stream.map((now) => now.account),
            Stream.changes,
          ),
          (account) => self.send({ _tag: 'AccountKnown', account }),
        ),
      ),
  },
  live: {
    each: liveKey,
    run: (self) =>
      Effect.gen(function* () {
        const data = yield* self.get;
        const { model } = data;
        const target = targetOf(data);
        if (target === null || model.account === null) return;
        const account = model.account;
        const reach = yield* Reach;
        const protocol = yield* Layer.build(reach.computer(target));
        const computer = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        const at = { plugin: model.plugin, name: model.instance };
        const statuses = Stream.runForEach(computer.Statuses(), (all) =>
          self.send({
            _tag: 'Heard',
            status: all[model.plugin]?.[model.instance] ?? null,
          }),
        );
        let kept = '';
        const log = computer.Log(at).pipe(
          Effect.catchTag('NoSuchInstance', () => Effect.succeed([])),
          Effect.tap((lines) => self.send({ _tag: 'LogRead', lines })),
          Effect.tap((lines) => {
            const text = JSON.stringify(lines);
            if (text === kept || lines.length === 0) return Effect.void;
            kept = text;
            return SaveLog({
              account,
              computer: model.computer,
              plugin: model.plugin,
              name: model.instance,
              lines,
            }).pipe(Effect.ignore);
          }),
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

export const data = { log: SavedLogs.follow(logArgsOf) };
