import { Context, Effect, Layer, Schema, Scope, type Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type LevelOf,
  OpfsSQLite,
  type SQLitePool,
} from '@kestack/std-toolkit/db/sqlite/opfs';
import { ESchema } from '@kestack/std-toolkit/eschema';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { ReplicaOpfs } from '@kestack/replica-toolkit/opfs';
import type { Storage } from '@kestack/connect-host-contract';
import {
  type FilesAt,
  type FilesService,
  folderAt,
  keepIn,
  ROOT_FOLDER,
} from './files.js';
import type { HostService } from '../../services/host/contract/index.js';
import type { Usage } from '../../shared/index.js';
import {
  keeperAt,
  memoryKeeper,
  unkeptKeeper,
  writerHere,
} from './kept/index.js';
import { movePicked } from './older.js';
import { poolHere } from './pool.js';
import { accountOf, measureTree } from './usage.js';

const list = OpfsSQLite.databases(['device']);

export class Tree extends Context.Service<
  Tree,
  LevelOf<typeof list, SQLiteDriver>
>()('@kestack/connect-plugin/Tree') {
  static readonly list = list;
}

const ROOT = 'connect-plugin';

const DEVICE = `${ROOT}:device`;

const table = StdTable.define('device').primary('pk', 'sk').build();

export const LastAccount = ESchema.make('LastAccount', {
  account: Schema.NullOr(Schema.String),
}).build();

export const deviceTable = StdTable.make(table, {
  lastAccount: table.singleEntity(LastAccount).default({ account: null }),
});

export type ReachableOf = (computer: string) => Stream.Stream<boolean>;

export interface Device {
  readonly lastAccount: Effect.Effect<string | null>;
  readonly tidy: Effect.Effect<void>;
  readonly remember: (account: string | null) => Effect.Effect<void>;
  readonly storage: (account: string) => Layer.Layer<ReplicaStorage>;
  readonly files: (
    account: string,
    host: HostService,
    reachable?: ReachableOf,
  ) => Effect.Effect<FilesService, never, Scope.Scope>;
  readonly keepAccounts: (
    keep: ReadonlyArray<string>,
  ) => Effect.Effect<void, unknown>;
  readonly keepComputers: (
    account: string,
    keep: ReadonlyArray<string>,
  ) => Effect.Effect<void, unknown>;
  readonly usage: Effect.Effect<Usage>;
}

const folderOf = (account: string, computer?: string) =>
  computer === undefined
    ? [ROOT_FOLDER, 'account', account]
    : [ROOT_FOLDER, 'account', account, 'computer', computer];

const opfsFiles = (
  account: string,
  host: HostService,
  reachable?: ReachableOf,
): Effect.Effect<FilesService, never, Scope.Scope> =>
  Effect.map(Effect.scope, (scope) => {
    const made = new Map<string, FilesAt>();
    return {
      at: (computer) => {
        let found = made.get(computer);
        if (found === undefined) {
          const folder = folderOf(account, computer);
          const directory = folderAt(folder, true);
          found = {
            directory,
            ...Effect.runSync(
              Scope.provide(scope)(
                keeperAt({
                  computer,
                  folder,
                  directory: () => Effect.runPromise(directory),
                  writer: writerHere,
                  host,
                  reachable: reachable?.(computer),
                }),
              ),
            ),
          };
          made.set(computer, found);
        }
        return found;
      },
    };
  });

const memoryFiles = (): Effect.Effect<FilesService> =>
  Effect.sync(() => {
    const made = new Map<string, FilesAt>();
    return {
      at: (computer) => {
        let found = made.get(computer);
        if (found === undefined)
          made.set(
            computer,
            (found = {
              directory: Effect.succeed(null),
              ...memoryKeeper(computer),
            }),
          );
        return found;
      },
    };
  });

const unkeptFiles = (host: HostService): Effect.Effect<FilesService> =>
  Effect.sync(() => ({
    at: (computer) => ({
      directory: Effect.succeed(null),
      ...unkeptKeeper(computer, host),
    }),
  }));

const forget = (keep: ReadonlyArray<string>, last: string | null) =>
  last !== null && !keep.includes(last);

const forgetIndexedDB = Effect.promise(async () => {
  const factory = (globalThis as { readonly indexedDB?: IDBFactory }).indexedDB;
  if (factory === undefined || typeof factory.databases !== 'function') return;
  const names = (await factory.databases()).flatMap(({ name }) =>
    name !== undefined && (name === ROOT || name.startsWith(`${ROOT}:`))
      ? [name]
      : [],
  );
  for (const name of names)
    await new Promise<void>((done) => {
      const request = factory.deleteDatabase(name);
      request.onsuccess = () => done();
      request.onerror = () => done();
      request.onblocked = () => done();
    });
});

export const poolDevice = (pool: SQLitePool): Device => {
  const tree = Effect.runSync(
    Effect.scoped(Layer.build(OpfsSQLite.under(Tree, ROOT, { pool }))).pipe(
      Effect.map(Context.get(Tree)),
    ),
  );
  const tidied = Effect.runSync(
    Effect.cached(
      movePicked(pool).pipe(
        Effect.andThen(
          Effect.scoped(
            Layer.build(OpfsSQLite.under(Tree, ROOT, { pool, tidy: true })),
          ),
        ),
        Effect.andThen(forgetIndexedDB),
        Effect.ignore,
      ),
    ),
  );
  const device = SQLite.bind(deviceTable, {
    database: tree.database('device'),
    mode: 'disposable',
    setup: 'onFirstUse',
  }).layer;
  const lastAccount = Effect.flatMap(tidied, () =>
    deviceTable.entities.lastAccount.get(),
  ).pipe(
    Effect.map(({ value }) => value.account),
    Effect.provide(device),
    Effect.orElseSucceed(() => null),
  );
  const remember = (account: string | null) =>
    deviceTable.entities.lastAccount
      .set({ account })
      .pipe(Effect.provide(device), Effect.ignore);
  return {
    lastAccount,
    tidy: tidied,
    remember,
    storage: (account) =>
      Layer.unwrap(
        Effect.as(tidied, ReplicaOpfs.layer({ prefix: account, pool })),
      ),
    files: (account, host, reachable) => opfsFiles(account, host, reachable),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        for (const file of yield* pool.files) {
          const account = accountOf(file);
          if (account !== null && !keep.includes(account))
            yield* pool.remove(file);
        }
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, yield* lastAccount)) yield* remember(null);
      }),
    keepComputers: (account, keep) =>
      keepIn([...folderOf(account), 'computer'], keep),
    usage: measureTree(DEVICE, pool),
  };
};

export const memoryDevice = (
  given?: Layer.Layer<ReplicaStorage>,
  keeps: 'here' | 'fake' | 'none' = 'here',
): Device => {
  let last: string | null = null;
  const storages = new Map<string, Layer.Layer<ReplicaStorage>>();
  const storageOf = (account: string) => {
    let found = storages.get(account);
    if (found === undefined)
      storages.set(account, (found = given ?? ReplicaMemory.shared().layer()));
    return found;
  };
  return {
    lastAccount: Effect.sync(() => last),
    tidy: Effect.void,
    remember: (account) => Effect.sync(() => void (last = account)),
    storage: storageOf,
    files: (account, host, reachable) =>
      keeps === 'fake'
        ? memoryFiles()
        : keeps === 'none'
          ? unkeptFiles(host)
          : opfsFiles(account, host, reachable),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        for (const account of storages.keys())
          if (!keep.includes(account)) storages.delete(account);
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, last)) last = null;
      }),
    keepComputers: (account, keep) =>
      keepIn([...folderOf(account), 'computer'], keep),
    usage: Effect.map(measureTree(DEVICE, null), (measured) => ({
      ...measured,
      accounts: [
        ...measured.accounts,
        ...[...storages.keys()]
          .filter((account) =>
            measured.accounts.every((each) => each.account !== account),
          )
          .map((account) => ({ account, ownBytes: 0, computers: [] })),
      ],
    })),
  };
};

const devices = new WeakMap<SQLitePool, Device>();

export const deviceHere = (): Device => {
  const pool = poolHere();
  if (pool === null) return memoryDevice();
  let device = devices.get(pool);
  if (device === undefined) devices.set(pool, (device = poolDevice(pool)));
  return device;
};

export const deviceFor = (storage: Storage): Device =>
  storage === 'persistent' ? deviceHere() : memoryDevice(undefined, 'none');
