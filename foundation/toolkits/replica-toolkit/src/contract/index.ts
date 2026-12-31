import { Context, Data } from 'effect';
import type { IR } from '@tanstack/db';
import type { Effect, Schema, Scope, Stream } from 'effect';

/** What storage fails with: a database that would not open, read, write or delete. */
export class ReplicaStorageError extends Data.TaggedError(
  'ReplicaStorageError',
)<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/** What a mutation's `run` fails with when the backend cannot be reached: a mutation with a `queue` keeps the change and sends it again. */
export class ReplicaOffline extends Data.TaggedError('ReplicaOffline')<{
  readonly cause?: unknown;
}> {}

/** What a read fails with when no partition serves it, or its query cannot be built. */
export class ReplicaPlanError extends Data.TaggedError('ReplicaPlanError')<{
  readonly message: string;
}> {}

/** The Service every Collection, Single, Group and Mutation reads: `ReplicaOpfs.layer`, `ReplicaIdb.layer` or `ReplicaMemory.layer`. */
export class ReplicaStorage extends Context.Service<
  ReplicaStorage,
  ReplicaStorageShape
>()('@kestack/replica-toolkit/ReplicaStorage') {}

export type StorageEngine = 'opfs' | 'idb' | 'memory';

export interface StoredRow {
  readonly id: string;
  readonly value: unknown;
}

export type IndexFields = ReadonlyArray<string>;

export interface DriverSpec {
  readonly path: string;
  readonly indexes: ReadonlyArray<IndexFields>;
}

export interface TableSpec extends DriverSpec {
  readonly shape: string;
}

export interface RowFilter {
  readonly index: IndexFields;
  readonly values: ReadonlyArray<ReadonlyArray<unknown>>;
}

export interface TableChange {
  readonly put: ReadonlyArray<StoredRow>;
  readonly remove: ReadonlyArray<string>;
  readonly meta: Readonly<Record<string, unknown>>;
}

export interface StoredTable {
  readonly read: (
    filter?: RowFilter,
  ) => Effect.Effect<ReadonlyArray<StoredRow>, ReplicaStorageError>;
  readonly get: (
    id: string,
  ) => Effect.Effect<StoredRow | undefined, ReplicaStorageError>;
  readonly meta: (
    key: string,
  ) => Effect.Effect<unknown | undefined, ReplicaStorageError>;
  readonly write: (
    change: TableChange,
  ) => Effect.Effect<void, ReplicaStorageError>;
}

export interface Table extends StoredTable {
  readonly path: string;
  readonly changes: Stream.Stream<TableChange>;
  readonly removed: Effect.Effect<void>;
}

export interface StorageDriver {
  readonly engine: StorageEngine;
  readonly prefix: string;
  readonly open: (
    spec: DriverSpec,
  ) => Effect.Effect<StoredTable, ReplicaStorageError, Scope.Scope>;
  readonly list: Effect.Effect<ReadonlyArray<string>, ReplicaStorageError>;
  readonly drop: (path: string) => Effect.Effect<void, ReplicaStorageError>;
}

export type Lock = <A, E, R>(
  name: string,
  effect: Effect.Effect<A, E, R>,
  whileWaiting?: Effect.Effect<void>,
) => Effect.Effect<A, E, R>;

export interface Broadcast {
  readonly send: (topic: string, message: unknown) => Effect.Effect<void>;
  readonly listen: (topic: string) => Stream.Stream<unknown>;
}

export interface ReplicaStorageShape {
  readonly engine: StorageEngine;
  readonly prefix: string;
  readonly open: (
    spec: TableSpec,
  ) => Effect.Effect<Table, ReplicaStorageError, Scope.Scope>;
  readonly list: (
    under: string,
  ) => Effect.Effect<ReadonlyArray<string>, ReplicaStorageError>;
  readonly remove: (under: string) => Effect.Effect<void, ReplicaStorageError>;
  readonly lock: Lock;
  readonly broadcast: Broadcast;
  readonly local: <A>(key: string, make: () => A) => A;
}

export interface SyncStatus {
  readonly loaded: boolean;
  readonly syncs: boolean;
  readonly synced: boolean;
  readonly fetching: boolean;
  readonly stale: boolean;
  readonly paused: boolean;
  readonly hasOlder: boolean;
  readonly loadingOlder: boolean;
  readonly at: number;
  readonly failures: number;
  readonly error: unknown;
}

/** What a read holds when its sync failed. */
export interface ReplicaSyncError {
  readonly _tag: 'ReplicaSyncError';
  readonly message: string;
}

export type ReplicaResult<A, E = ReplicaSyncError> =
  | { readonly _tag: 'Pending' }
  | {
      readonly _tag: 'Success';
      readonly value: A;
      readonly fetching: boolean;
      readonly stale: boolean;
      readonly paused: boolean;
      readonly hasOlder: boolean;
      readonly loadingOlder: boolean;
      readonly at: number;
    }
  | {
      readonly _tag: 'Failure';
      readonly error: E;
      readonly value: A | null;
      readonly fetching: boolean;
      readonly failures: number;
    };

export interface ReadData<A, E> {
  readonly schema: Schema.Codec<ReplicaResult<A, E>, unknown, never, never>;
  readonly initial: ReplicaResult<A, E>;
}

export interface ReadFollow<Held, Args, A, E, R> {
  readonly args: (held: Held) => Args;
  readonly read: (given: {
    readonly args: Args;
    readonly set: (value: ReplicaResult<A, E>) => Effect.Effect<void>;
  }) => Effect.Effect<void, never, R | Scope.Scope>;
}

export interface Requiring<Key> {
  readonly services: ReadonlyArray<Key>;
}

export interface Writable<Optimistic, Commit> {
  readonly '~writes'?: {
    readonly optimistic: Optimistic;
    readonly commit: Commit;
  };
}

export interface Read {
  readonly alias: string;
  readonly collection: unknown;
  readonly where: ReadonlyArray<IR.BasicExpression>;
}

export interface Leased {
  readonly status: () => SyncStatus;
  readonly listen: (tell: () => void) => () => void;
}

export interface Observed<A> extends Leased {
  readonly value: () => A;
  readonly empty: () => boolean;
}

export type Unsent = { readonly path: string; readonly id: string } & (
  | { readonly op: 'insert'; readonly row: object }
  | { readonly op: 'update'; readonly change: (draft: any) => void }
  | { readonly op: 'delete' }
);

export interface Target {
  readonly key: string;
  readonly writes: Readonly<Record<string, (...args: Array<any>) => void>>;
  readonly unsent: (
    add: (change: Unsent) => void,
  ) => Readonly<Record<string, (...args: Array<any>) => void>>;
  readonly confirms: Readonly<
    Record<
      string,
      (...args: Array<any>) => Effect.Effect<void, ReplicaStorageError>
    >
  >;
  readonly refreshed: Effect.Effect<void, ReplicaStorageError>;
}

export interface GroupTarget {
  readonly refresh: Effect.Effect<void, ReplicaStorageError>;
}
