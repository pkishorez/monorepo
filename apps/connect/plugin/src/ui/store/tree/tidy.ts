import { Effect, Stream } from 'effect';
import { Store } from '@kestack/std-toolkit/replica';
import type { ReplicaOf } from '@kestack/std-toolkit/replica';
import { Account, Connect, sessionHere } from '../../shared/index.js';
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
