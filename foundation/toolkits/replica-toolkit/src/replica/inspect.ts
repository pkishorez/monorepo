import { Effect, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { ReplicaStorage } from '../contract/index.js';
import type {
  ReplicaStorageError,
  ReplicaStorageShape,
} from '../contract/index.js';
import { directoryOf, messageOf } from './tables/index.js';

export const Inspection = Schema.Struct({
  engine: Schema.String,
  prefix: Schema.String,
  branches: Schema.Array(Schema.String),
  partitions: Schema.Array(
    Schema.Struct({
      path: Schema.String,
      collection: Schema.String,
      kind: Schema.String,
      partition: Schema.String,
      phase: Schema.String,
      checkedAt: Schema.NullOr(Schema.Number),
      failures: Schema.Number,
      error: Schema.NullOr(Schema.String),
      readers: Schema.Number,
      size: Schema.Number,
      cursor: Schema.Unknown,
    }),
  ),
  singles: Schema.Array(
    Schema.Struct({
      path: Schema.String,
      key: Schema.String,
      checkedAt: Schema.NullOr(Schema.Number),
    }),
  ),
});
export type Inspection = typeof Inspection.Type;

export interface Inspect {
  readonly data: {
    readonly schema: Schema.Codec<Inspection | null, unknown, never, never>;
    readonly initial: null;
  };
  readonly read: () => {
    readonly read: (given: {
      readonly set: (value: Inspection | null) => Effect.Effect<void>;
    }) => Effect.Effect<void, never, ReplicaStorage | Scope.Scope>;
  };
  readonly effect: {
    readonly stream: Stream.Stream<Inspection, never, ReplicaStorage>;
    readonly snapshot: Effect.Effect<
      Inspection,
      ReplicaStorageError,
      ReplicaStorage
    >;
  };
}

const within = (names: ReadonlyArray<string>) => (path: string) => {
  const segments = path.split('/');
  return (
    segments.length > names.length * 2 &&
    names.every((name, at) => segments[at * 2] === name)
  );
};

const listed = (storage: ReplicaStorageShape) =>
  storage.local('@kestack/replica-toolkit/listed', () => ({
    tables: -1,
    paths: [] as ReadonlyArray<string>,
  }));

const storedPaths = (storage: ReplicaStorageShape) =>
  Effect.gen(function* () {
    const cache = listed(storage);
    const tables = directoryOf(storage).layout();
    if (cache.tables === tables) return cache.paths;
    const paths = yield* storage.list('');
    cache.tables = tables;
    cache.paths = paths;
    return paths;
  });

const snapshotOf = (
  storage: ReplicaStorageShape,
  names: ReadonlyArray<string>,
  paths: Effect.Effect<ReadonlyArray<string>, ReplicaStorageError>,
) =>
  Effect.gen(function* () {
    const inside = within(names);
    const branches = (yield* paths).filter(inside);
    const tables = directoryOf(storage)
      .inspect()
      .filter((table) => inside(table.path));
    const partitions: Array<Inspection['partitions'][number]> = [];
    const singles: Array<Inspection['singles'][number]> = [];
    for (const table of tables)
      for (const part of table.parts) {
        const { status } = part;
        partitions.push({
          path: table.path,
          collection: table.name,
          kind: table.kind,
          partition: part.pkey,
          phase: status.phase,
          checkedAt: status.checkedAt,
          failures: status.failures,
          error: status.error === null ? null : messageOf(status.error),
          readers: part.readers,
          size: table.size,
          cursor: status.state,
        });
        if (table.kind === 'single')
          singles.push({
            path: table.path,
            key: String(part.key.values[0] ?? ''),
            checkedAt: status.checkedAt,
          });
      }
    return {
      engine: storage.engine,
      prefix: storage.prefix,
      branches: [
        ...new Set([
          ...branches,
          ...tables.filter(({ persist }) => !persist).map(({ path }) => path),
        ]),
      ].sort(),
      partitions,
      singles,
    } satisfies Inspection;
  });

export const inspectOf = (names: ReadonlyArray<string>): Inspect => {
  const snapshot = Effect.flatMap(ReplicaStorage, (storage) =>
    snapshotOf(storage, names, storage.list('')),
  );
  const stream: Stream.Stream<Inspection, never, ReplicaStorage> =
    Stream.unwrap(
      Effect.map(ReplicaStorage, (storage) =>
        directoryOf(storage).tick.changes.pipe(
          Stream.mapEffect(() =>
            Effect.result(snapshotOf(storage, names, storedPaths(storage))),
          ),
          Stream.filterMap((found) => found),
          Stream.changesWith(
            (left, right) => JSON.stringify(left) === JSON.stringify(right),
          ),
        ),
      ),
    );
  return {
    data: { schema: Schema.NullOr(Inspection), initial: null },
    read: () => ({ read: ({ set }) => Stream.runForEach(stream, set) }),
    effect: { stream, snapshot },
  };
};
