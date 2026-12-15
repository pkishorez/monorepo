import { Context, Duration, Effect, Hash, Layer, Schema, Stream } from 'effect';
import type { Command } from '@kestack/kabuki';
import { ReplicaStorage } from '../../contract/index.js';
import type {
  ReplicaPlanError,
  Target,
  ReplicaStorageError,
  ReplicaStorageShape,
  StoredTable,
} from '../../contract/index.js';
import { makeService } from './service.js';
import type { Info, Service } from './service.js';
import { canonical } from './source/index.js';
import type { Keys } from './source/index.js';
import { compareVersions } from './table/index.js';
import type {
  Kept,
  LiveTable,
  PartKey,
  RowCodec,
  TableConfig,
  Versions,
  Where,
} from './table/index.js';

export type Codec<T> = Schema.Codec<T, any, never, never>;

export type RowSync =
  | { readonly status: 'synced' }
  | { readonly status: 'pending'; readonly op: 'insert' | 'update' };

export interface TableSpec extends TableConfig {
  readonly names: ReadonlyArray<string>;
  readonly keep: (storage: ReplicaStorageShape) => Kept;
  readonly focus: (table: LiveTable) => ReadonlyArray<Effect.Effect<void>>;
  readonly decorate: (row: object, id: string, keys: Keys) => object;
}

export interface Access {
  readonly canSync: (info: Info) => boolean;
  readonly keys: (
    info: Info,
    where: Where,
  ) => ReadonlyArray<PartKey> | ReplicaPlanError;
  readonly refresh: (
    info: Info,
  ) => Effect.Effect<ReadonlyArray<Effect.Effect<void>>, ReplicaStorageError>;
  readonly target: (info: Info) => Target;
}

export interface Commands {
  readonly command: <Args, Out, E, R>(
    name: string,
    run: (args: Args) => Effect.Effect<Out, E, R>,
  ) => (args: Args) => Command<Out | void, R>;
}

export interface AnyGroup {
  readonly names: ReadonlyArray<string>;
  readonly path: (keys: never) => string;
}

export interface NoGroup {
  readonly names: ReadonlyArray<string>;
  readonly path: (keys: {}) => string;
}

export type KeysOf<G> = G extends { readonly path: (keys: infer K) => string }
  ? K
  : {};

export type Decorated<Row, K> = Row & { readonly $sync: RowSync } & {
  readonly [Name in keyof K as `$${Name & string}`]: string;
};

export type Selection<K> = {
  readonly [Name in keyof K]?: string | ReadonlyArray<string>;
};

export type KeyedArgs<K, T extends ReadonlyArray<unknown>> = {} extends K
  ? T
  : [keys: K, ...rest: T];

export type Draft<T> = { -readonly [Field in keyof T]: T[Field] };

export interface GroupConfirms {
  readonly refresh: () => void;
}

export type KeysArgs<K> = {} extends K ? [keys?: K] : [keys: K];

const SERVICE: unique symbol = Symbol.for(
  '@kestack/replica-toolkit/service',
) as never;

const SYNCED: RowSync = { status: 'synced' };

const GC_TIME = 5 * 60_000;

export const keyOfArgs = (args: unknown): string => canonical(args ?? {});

export const fingerprintOf = (schema: Schema.Top, extra: unknown): string => {
  let shape: string;
  try {
    shape = JSON.stringify(Schema.toJsonSchemaDocument(schema));
  } catch {
    shape = String(schema.ast);
  }
  return String(Hash.string(`${shape}|${JSON.stringify(extra)}`));
};

export const millisOf = (
  input: Duration.Input | undefined,
  fallback: number,
): number =>
  input === undefined
    ? fallback
    : Duration.toMillis(Duration.fromInputUnsafe(input));

export const gcTimeOf = (input: Duration.Input | undefined): number =>
  millisOf(input, GC_TIME);

export const codecOf = <T>(schema: Codec<T>) => {
  const encode = Schema.encodeSync(schema);
  const decode = Schema.decodeUnknownSync(schema);
  return {
    encode: (value: T): unknown => encode(value),
    decode: (value: unknown): T => decode(value),
  };
};

const decorateWith =
  (names: ReadonlyArray<string>) =>
  (row: object, _id: string, keys: Keys): object => ({
    ...row,
    $sync: SYNCED,
    ...Object.fromEntries(names.map((name) => [`$${name}`, keys[name] ?? ''])),
  });

const lastWriteWins: Versions = {
  versioned: false,
  newer: () => false,
  kept: (rows) => Effect.succeed(rows),
};

const byVersion = (codec: RowCodec<any>): Versions => {
  const newer = (current: object | undefined, row: object) =>
    current !== undefined &&
    compareVersions(codec.version(current), codec.version(row)) > 0;
  return {
    versioned: true,
    newer,
    kept: (rows, known) =>
      Effect.filter(rows, (row) =>
        Effect.map(known(row), (current) => !newer(current, row)),
      ),
  };
};

export const versionsOf = (
  codec: RowCodec<any>,
  versioned: boolean,
): Versions => (versioned ? byVersion(codec) : lastWriteWins);

export const onDisk = (storage: ReplicaStorageShape): Kept => ({
  persist: true,
  open: storage.open,
  list: storage.list,
  lock: storage.lock,
  broadcast: storage.broadcast,
});

export const inMemory = (memoryTable: () => StoredTable) => (): Kept => ({
  persist: false,
  open: ({ path }) =>
    Effect.sync(() => ({
      ...memoryTable(),
      path,
      changes: Stream.never,
      removed: Effect.never,
    })),
  list: () => Effect.succeed([]),
  lock: null,
  broadcast: null,
});

export const splitKeys = (names: ReadonlyArray<string>, given: unknown) => {
  const all = (given ?? {}) as Record<string, unknown>;
  const keys: Record<string, string> = {};
  const rest: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(all))
    if (names.includes(field)) keys[field] = String(value);
    else rest[field] = value;
  return { keys: keys as Keys, rest };
};

export const define = <Shape>(options: {
  readonly spec: Omit<TableSpec, 'decorate'>;
  readonly access: Access;
  readonly shape: (service: Service) => Shape;
}) => {
  const { spec } = options;
  const tag = Context.Service<Shape>(
    `@kestack/replica-toolkit/${spec.kind}/${[...spec.names, spec.name].join('/')}`,
  );
  const full: TableSpec = { ...spec, decorate: decorateWith(spec.names) };
  const layer = Layer.effect(
    tag,
    Effect.map(
      makeService(full, options.access),
      (service): Shape =>
        Object.assign(options.shape(service) as object, {
          [SERVICE]: service,
        }) as Shape,
    ),
  );
  const service = Effect.map(
    tag,
    (shape) => (shape as { readonly [SERVICE]: Service })[SERVICE],
  );
  return { tag, layer, service, services: [tag, ReplicaStorage] };
};
