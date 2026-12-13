import { Effect, Layer, Stream } from 'effect';
import type { Context } from 'effect';
import {
  Replicas,
  type ReplicaOf,
  type Store,
} from '@kestack/std-toolkit/replica';
import type { Here } from '../services/here/contract/index.js';
import { fakeHere } from '../services/here/fake/index.js';
import { Host } from '../services/host/contract/index.js';
import { fakeHost } from '../services/host/fake/index.js';
import { hostLayer } from '../services/host/real/index.js';
import { Account, Connect, Transport, usable } from '../shared/index.js';
import { type Saved, savedLayer } from '../shared/index.js';
import { Files } from './tree/files.js';
import { selfPrune } from './tree/tidy.js';
import { type Device, memoryDevice } from './tree/tree.js';

export type AnyReplica = ReplicaOf<string, any, any, any>;

export type IdsOf<Rs extends ReadonlyArray<AnyReplica>> =
  Rs[number] extends infer X
    ? X extends Context.Key<infer I, any>
      ? I
      : never
    : never;

export type KitGives<Rs extends ReadonlyArray<AnyReplica>> =
  | Account
  | Files
  | Host
  | Saved
  | Here
  | IdsOf<readonly [typeof Connect]>
  | IdsOf<Rs>;

export const kitLayer = <const Rs extends ReadonlyArray<AnyReplica>>(options: {
  readonly account: string;
  readonly replicas: Rs;
  readonly device: Device;
  readonly here: Layer.Layer<Here>;
  readonly host?: Layer.Layer<Host>;
}): Layer.Layer<KitGives<Rs>, never, Transport> => {
  const { account, replicas, device, here, host = hostLayer() } = options;
  const store = device.store(account);
  const replicasLayer = Replicas.layer(
    [Connect, ...replicas] as ReadonlyArray<AnyReplica>,
    store,
  ) as unknown as Layer.Layer<KitGives<Rs>, never, Transport | Account>;
  const pruning = Layer.effectDiscard(
    Effect.forkScoped(selfPrune(device, replicas)),
  ).pipe(Layer.provide(store));
  const files = Layer.effect(
    Files,
    Effect.gen(function* () {
      const current = yield* Host;
      const transport = yield* Transport;
      const reachable = (computer: string) =>
        Stream.zipLatestWith(
          transport.reach,
          transport.session.pipe(
            Stream.filter((session) => session.account === account),
          ),
          (reach, { computers }) =>
            reach._tag === 'Answers' &&
            computers.some((each) => each.id === computer && usable(each)),
        ).pipe(Stream.changes);
      return yield* device.files(account, current, reachable);
    }),
  );
  return Layer.mergeAll(
    (savedLayer(replicas) as Layer.Layer<Saved, never, IdsOf<Rs>>).pipe(
      Layer.provideMerge(replicasLayer),
    ),
    pruning,
    files.pipe(Layer.provideMerge(host)),
    here,
  ).pipe(Layer.provideMerge(Layer.succeed(Account, account)));
};

export const layer = <
  const Rs extends ReadonlyArray<AnyReplica> = readonly [],
>(options: {
  readonly transport: Layer.Layer<Transport>;
  readonly replicas?: Rs;
  readonly account?: string;
  readonly store?: Layer.Layer<Store>;
  readonly host?: Layer.Layer<Host>;
  readonly here?: Layer.Layer<Here>;
}): Layer.Layer<KitGives<Rs> | Transport> =>
  kitLayer({
    account: options.account ?? 'test',
    replicas: options.replicas ?? ([] as unknown as Rs),
    device: memoryDevice(options.store, 'fake'),
    here: options.here ?? fakeHere(),
    host: options.host ?? fakeHost().layer,
  }).pipe(Layer.provideMerge(options.transport));
