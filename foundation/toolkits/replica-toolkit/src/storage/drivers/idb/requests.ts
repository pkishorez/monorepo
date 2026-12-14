import { Effect } from 'effect';
import { ReplicaStorageError } from '../../../contract/index.js';

export const failed = (message: string) => (cause: unknown) =>
  new ReplicaStorageError({ message, cause });

export const factory = Effect.suspend(() => {
  const found = (globalThis as { readonly indexedDB?: IDBFactory }).indexedDB;
  return found === undefined
    ? Effect.fail(
        new ReplicaStorageError({ message: 'IndexedDB is not available here' }),
      )
    : Effect.succeed(found);
});

export const request = <A>(
  message: string,
  make: () => IDBRequest<A>,
): Effect.Effect<A, ReplicaStorageError> =>
  Effect.callback<A, ReplicaStorageError>((resume) => {
    try {
      const asked = make();
      asked.onsuccess = () => resume(Effect.succeed(asked.result));
      asked.onerror = () => resume(Effect.fail(failed(message)(asked.error)));
    } catch (cause) {
      resume(Effect.fail(failed(message)(cause)));
    }
  });

export const committed = (
  message: string,
  open: () => IDBTransaction,
  fill: (transaction: IDBTransaction) => void,
): Effect.Effect<void, ReplicaStorageError> =>
  Effect.callback<void, ReplicaStorageError>((resume) => {
    const fail = (cause: unknown) =>
      resume(Effect.fail(failed(message)(cause)));
    let transaction: IDBTransaction | undefined;
    try {
      transaction = open();
      const opened = transaction;
      opened.oncomplete = () => resume(Effect.void);
      opened.onabort = () => fail(opened.error);
      fill(opened);
    } catch (cause) {
      if (transaction === undefined) fail(cause);
      else {
        transaction.onabort = () => fail(cause);
        transaction.abort();
      }
    }
  });

const isKey = (value: unknown): value is string | number =>
  typeof value === 'string' ||
  (typeof value === 'number' && !Number.isNaN(value) && !Object.is(value, -0));

export const keyOf = (
  tuple: ReadonlyArray<unknown>,
): IDBValidKey | undefined => {
  if (!tuple.every(isKey)) return undefined;
  return tuple.length === 1 ? tuple[0] : [...tuple];
};
