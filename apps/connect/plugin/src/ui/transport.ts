import {
  Context,
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';

const ComputerKind = Schema.Literals(['mac', 'linux', 'windows']);

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  online: Schema.Boolean,
  kind: Schema.optionalKey(Schema.NullOr(ComputerKind)),
});
export type Computer = typeof Computer.Type;

const Computers = Schema.Array(Computer);

export interface Kept {
  readonly read: (key: string) => Effect.Effect<string | null>;
  readonly write: (key: string, text: string) => Effect.Effect<void>;
}

export interface TransportService {
  readonly computers: Stream.Stream<ReadonlyArray<Computer>>;
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly kept: Kept;
}

export class Transport extends Context.Service<Transport, TransportService>()(
  '@kestack/connect-plugin/Transport',
) {}

export const COMPUTERS_PATH = '/computers';

const ASK_AGAIN = '15 seconds';

const here = (path: string) =>
  new URL(path, globalThis.location?.href ?? 'http://localhost/').href;

const sameOrigin = (path: string) =>
  RpcClient.layerProtocolHttp({ url: here(path) }).pipe(
    Layer.provide([
      FetchHttpClient.layer,
      RpcSerialization.layerNdjson,
      Layer.succeed(FetchHttpClient.RequestInit, { credentials: 'include' }),
    ]),
  );

const decodeComputers = Schema.decodeUnknownEffect(Computers);

const askComputers = Effect.tryPromise(() =>
  fetch(here(COMPUTERS_PATH), { credentials: 'include' }).then((answer) =>
    answer.ok ? answer.json() : Promise.reject(new Error(`${answer.status}`)),
  ),
).pipe(Effect.flatMap(decodeComputers));

const STORE = 'kept';

const database = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open('connect-plugin', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });

const asked = <A>(
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<A>,
) =>
  Effect.promise(() =>
    database()
      .then(
        (db) =>
          new Promise<A | null>((resolve) => {
            const request = ask(db.transaction(STORE, mode).objectStore(STORE));
            request.onsuccess = () => resolve(request.result ?? null);
            request.onerror = () => resolve(null);
          }),
      )
      .catch(() => null),
  );

const inIndexedDb: Kept = {
  read: (key) =>
    Effect.map(
      asked('readonly', (store) => store.get(key) as IDBRequest<string>),
      (found) => (typeof found === 'string' ? found : null),
    ),
  write: (key, text) =>
    Effect.asVoid(asked('readwrite', (store) => store.put(text, key))),
};

export const inMemory = (): Kept => {
  const kept = new Map<string, string>();
  return {
    read: (key) => Effect.sync(() => kept.get(key) ?? null),
    write: (key, text) => Effect.sync(() => void kept.set(key, text)),
  };
};

const real: Layer.Layer<Transport> = Layer.succeed(Transport, {
  computers: Stream.fromEffectSchedule(
    Effect.option(askComputers),
    Schedule.spaced(ASK_AGAIN),
  ).pipe(
    Stream.flatMap((found) =>
      Option.isSome(found) ? Stream.make(found.value) : Stream.empty,
    ),
    Stream.changesWith(sameList),
  ),
  protocol: (computer) => sameOrigin(`/c/${encodeURIComponent(computer)}/rpc`),
  kept: inIndexedDb,
});

function sameList(a: ReadonlyArray<Computer>, b: ReadonlyArray<Computer>) {
  return JSON.stringify(a) === JSON.stringify(b);
}

const fake = (options: {
  readonly computers:
    | ReadonlyArray<Computer>
    | SubscriptionRef.SubscriptionRef<ReadonlyArray<Computer>>;
  readonly protocol: (computer: string) => Layer.Layer<RpcClient.Protocol>;
  readonly kept?: Kept;
}): Layer.Layer<Transport> =>
  Layer.succeed(Transport, {
    computers: SubscriptionRef.isSubscriptionRef(options.computers)
      ? SubscriptionRef.changes(
          options.computers as SubscriptionRef.SubscriptionRef<
            ReadonlyArray<Computer>
          >,
        )
      : Stream.concat(
          Stream.make(options.computers as ReadonlyArray<Computer>),
          Stream.never,
        ),
    protocol: options.protocol,
    kept: options.kept ?? inMemory(),
  });

export const Transports = { real, fake, inMemory } as const;
