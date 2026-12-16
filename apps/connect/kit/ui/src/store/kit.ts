import { Effect, Layer, Stream } from 'effect';
import type { Context } from 'effect';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import type { Here } from '../services/here/contract/index.js';
import { fakeHere } from '../services/here/fake/index.js';
import { Host } from '../services/host/contract/index.js';
import { fakeHost } from '../services/host/fake/index.js';
import {
  Account,
  AgentChoices,
  type AnyCollection,
  ChatList,
  ChatRows,
  Computers,
  PickedRows,
  type Saved,
  savedLayer,
  Transport,
  usable,
} from '../shared/index.js';
import { Files } from './tree/files.js';
import { selfPrune } from './tree/tidy.js';
import { type Device, memoryDevice } from './tree/tree.js';

type IdsOf<Cs extends ReadonlyArray<Context.Key<any, any>>> =
  Cs[number] extends infer X
    ? X extends Context.Key<infer I, any>
      ? I
      : never
    : never;

export type KitGives<Cs extends ReadonlyArray<AnyCollection>> =
  | Account
  | Files
  | Host
  | Saved
  | Here
  | ReplicaStorage
  | IdsOf<
      readonly [
        typeof AgentChoices,
        typeof ChatList,
        typeof ChatRows,
        typeof Computers,
        typeof PickedRows,
      ]
    >
  | IdsOf<Cs>;

export const kitLayer = <
  const Cs extends ReadonlyArray<AnyCollection>,
>(options: {
  readonly account: string;
  readonly collections: Cs;
  readonly device: Device;
  readonly here: Layer.Layer<Here>;
  readonly host: Layer.Layer<Host>;
}): Layer.Layer<KitGives<Cs>, never, Transport> => {
  const { account, collections, device, here, host } = options;
  const replica = Layer.mergeAll(
    savedLayer(collections),
    Layer.effectDiscard(Effect.forkScoped(selfPrune(device, collections))),
  ).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        ChatRows.layer.pipe(Layer.provide(host)),
        ChatList.layer.pipe(Layer.provide(host)),
        AgentChoices.layer.pipe(Layer.provide(host)),
        Computers.layer,
        PickedRows.layer,
        ...collections.map(({ layer }) => layer),
      ),
    ),
    Layer.provideMerge(device.storage(account)),
  ) as Layer.Layer<KitGives<Cs>, never, Transport | Account>;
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
    replica,
    files.pipe(Layer.provideMerge(host)),
    here,
  ).pipe(Layer.provideMerge(Layer.succeed(Account, account)));
};

export const layer = <
  const Cs extends ReadonlyArray<AnyCollection> = readonly [],
>(options: {
  readonly transport: Layer.Layer<Transport>;
  readonly collections?: Cs;
  readonly account?: string;
  readonly storage?: Layer.Layer<ReplicaStorage>;
  readonly host?: Layer.Layer<Host>;
  readonly here?: Layer.Layer<Here>;
}): Layer.Layer<KitGives<Cs> | Transport> =>
  kitLayer({
    account: options.account ?? 'test',
    collections: options.collections ?? ([] as unknown as Cs),
    device: memoryDevice(options.storage, 'fake'),
    here: options.here ?? fakeHere(),
    host: options.host ?? fakeHost().layer,
  }).pipe(Layer.provideMerge(options.transport));
