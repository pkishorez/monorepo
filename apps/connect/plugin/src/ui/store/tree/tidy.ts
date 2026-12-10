import { Effect, Schema, Stream } from 'effect';
import { Tidy } from '@kestack/connect-protocol/forward';
import { Store } from '@kestack/std-toolkit/replica';
import type { ReplicaOf } from '@kestack/std-toolkit/replica';
import { Account, Connect, sessionHere } from '../replica/connect.js';
import type { Device } from './tree.js';

type AnyReplica = ReplicaOf<string, any, any, any>;

const keptOf = (
  replicas: ReadonlyArray<AnyReplica>,
  keep: ReadonlyArray<string>,
  connect: boolean,
) =>
  (connect
    ? [[Connect], ...replicas.map((replica) => [replica, keep])]
    : []) as never;

export const keepComputers = (
  device: Device,
  replicas: ReadonlyArray<AnyReplica>,
  account: string,
  keep: ReadonlyArray<string>,
  connect: boolean,
) =>
  Effect.gen(function* () {
    const store = yield* Store;
    yield* store.prune(keptOf(replicas, keep, connect));
    yield* device.keepComputers(account, keep);
  });

const decode = Schema.decodeUnknownEffect(Tidy);

export const tidyWith =
  (device: Device, replicas: ReadonlyArray<AnyReplica>) =>
  (given: unknown): Promise<void> =>
    Effect.runPromise(
      Effect.gen(function* () {
        const plan = yield* decode(given);
        if (plan._tag === 'Accounts')
          return yield* device.keepAccounts(plan.keep);
        yield* keepComputers(
          device,
          replicas,
          plan.account,
          plan.keep,
          plan.keep.length > 0,
        ).pipe(Effect.provide(device.store(plan.account)));
      }).pipe(
        Effect.mapError((cause) =>
          cause instanceof Error ? cause : new Error(String(cause)),
        ),
      ),
    );

export const selfPrune = (
  device: Device,
  replicas: ReadonlyArray<AnyReplica>,
) =>
  Effect.flatMap(Account, (account) =>
    Stream.runForEach(sessionHere, ({ computers }) =>
      keepComputers(
        device,
        replicas,
        account,
        computers.map(({ id }) => id),
        true,
      ).pipe(Effect.ignore),
    ),
  );
