import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { AccountAsked, reachable } from '../../../../shared/index.ts';
import type { ComputersShape } from './shape.ts';

export const tellToCheck = Command.make('tellToCheck', {
  args: Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
  run: ({ computers }) =>
    Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
      Effect.forEach(computers, (at) => Effect.ignore(checkWithCloud(at)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});

export const reload = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const which = { account: props.account.id };
    yield* Effect.all(
      [
        KnownComputers.effect.refresh(which),
        KnownApps.effect.refresh(which),
        KnownNews.effect.refresh(which),
      ],
      { discard: true },
    );
    yield* Effect.all(
      [
        KnownComputers.effect.snapshot(which),
        KnownApps.effect.snapshot(which),
        KnownNews.effect.snapshot(which),
      ],
      { concurrency: 'unbounded', discard: true },
    );
    yield* (yield* CloudUi).checkRelease;
  }).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const update = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { checkWithCloud } = yield* ConnectServer;
    yield* (yield* Cloud).update;
    yield* Effect.forEach(
      reachable(yield* self.get),
      ({ address, key }) => Effect.ignore(checkWithCloud({ address, key })),
      { concurrency: 'unbounded', discard: true },
    );
    yield* Effect.ignore((yield* CloudUi).checkRelease, { log: true });
    yield* self.send({ _tag: 'Updated' });
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'NotUpdated', why: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'NotUpdated', why: String(defect) }),
    ),
  );

export const changeAccounts = Command.make('changeAccounts', {
  args: AccountAsked,
  run: ({ ask }) =>
    Effect.flatMap(CloudUi, (cloudUi) => cloudUi.changeAccounts(ask)).pipe(
      Effect.ignore({ log: true }),
    ),
});
