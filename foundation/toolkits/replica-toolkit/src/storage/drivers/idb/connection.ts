import { Deferred, Effect, Exit, Scope } from 'effect';
import { ReplicaStorageError } from '../../../contract/index.js';
import type { DriverSpec, IndexFields } from '../../../contract/index.js';
import { failed } from './requests.js';

export const ROWS = 'rows';
export const META = 'meta';

export const indexName = (fields: IndexFields) => JSON.stringify(fields);

const shut = (path: string) =>
  new ReplicaStorageError({ message: `${path} is closed` });

const keyPathOf = (fields: IndexFields): string | Array<string> =>
  fields.length === 1
    ? `value.${fields[0]}`
    : fields.map((field) => `value.${field}`);

const missing = (db: IDBDatabase, indexes: DriverSpec['indexes']) => {
  if (
    !db.objectStoreNames.contains(ROWS) ||
    !db.objectStoreNames.contains(META)
  )
    return true;
  const names = db.transaction(ROWS).objectStore(ROWS).indexNames;
  return indexes.some((fields) => !names.contains(indexName(fields)));
};

const undo = (upgrade: IDBTransaction | null) => {
  try {
    upgrade?.abort();
  } catch {
    return;
  }
};

const connect = (
  idb: IDBFactory,
  name: string,
  indexes: DriverSpec['indexes'],
  version?: number,
) =>
  Effect.callback<IDBDatabase, unknown>((resume) => {
    let gone = false;
    let stop = () => {};
    try {
      const asked =
        version === undefined ? idb.open(name) : idb.open(name, version);
      stop = () => undo(asked.transaction);
      asked.onupgradeneeded = () => {
        if (gone) return stop();
        const db = asked.result;
        const rows = db.objectStoreNames.contains(ROWS)
          ? asked.transaction!.objectStore(ROWS)
          : db.createObjectStore(ROWS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
        for (const fields of indexes)
          if (!rows.indexNames.contains(indexName(fields)))
            rows.createIndex(indexName(fields), keyPathOf(fields));
      };
      asked.onsuccess = () => {
        if (gone) asked.result.close();
        else resume(Effect.succeed(asked.result));
      };
      asked.onerror = () => resume(Effect.fail(asked.error));
    } catch (cause) {
      resume(Effect.fail(cause));
    }
    return Effect.sync(() => {
      gone = true;
      stop();
    });
  });

const lacking = (db: IDBDatabase, indexes: DriverSpec['indexes']) =>
  Effect.try({ try: () => missing(db, indexes), catch: (cause) => cause }).pipe(
    Effect.tapError(() => Effect.sync(() => db.close())),
  );

const upToDate = (
  idb: IDBFactory,
  name: string,
  indexes: DriverSpec['indexes'],
): Effect.Effect<IDBDatabase, unknown> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      for (let tries = 0; ; tries++) {
        const db = yield* restore(connect(idb, name, indexes));
        if (!(yield* lacking(db, indexes))) return db;
        const version = db.version + 1;
        db.close();
        const upgraded = yield* Effect.result(
          restore(connect(idb, name, indexes, version)),
        );
        if (upgraded._tag === 'Success') return upgraded.success;
        if (tries >= 3) return yield* Effect.fail(upgraded.failure);
      }
    }),
  );

export const connection = (
  idb: IDBFactory,
  spec: DriverSpec,
  name: string,
): Effect.Effect<
  Effect.Effect<IDBDatabase, ReplicaStorageError>,
  never,
  Scope.Scope
> =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    let current: IDBDatabase | null = null;
    let pending: Deferred.Deferred<IDBDatabase, ReplicaStorageError> | null =
      null;
    let closed = false;
    yield* Scope.addFinalizer(
      scope,
      Effect.sync(() => {
        closed = true;
        current?.close();
        current = null;
      }),
    );
    const keep = (db: IDBDatabase) => {
      if (closed) return db.close();
      current = db;
      db.onversionchange = () => {
        db.close();
        if (current === db) current = null;
      };
    };
    const settle =
      (deferred: Deferred.Deferred<IDBDatabase, ReplicaStorageError>) =>
      (exit: Exit.Exit<IDBDatabase, ReplicaStorageError>) =>
        Effect.sync(() => {
          pending = null;
          if (Exit.isSuccess(exit)) keep(exit.value);
          Deferred.doneUnsafe(
            deferred,
            Exit.hasInterrupts(exit) ? Effect.fail(shut(spec.path)) : exit,
          );
        });
    return Effect.suspend(() => {
      if (closed) return Effect.fail(shut(spec.path));
      if (current !== null) return Effect.succeed(current);
      if (pending !== null) return Deferred.await(pending);
      const deferred = Deferred.makeUnsafe<IDBDatabase, ReplicaStorageError>();
      pending = deferred;
      return Effect.andThen(
        Effect.forkIn(
          upToDate(idb, name, spec.indexes).pipe(
            Effect.mapError(failed(`open ${spec.path}`)),
            Effect.onExit(settle(deferred)),
          ),
          scope,
          { startImmediately: true },
        ),
        Deferred.await(deferred),
      );
    });
  });
