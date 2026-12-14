import { Context, Effect, Layer, Schema, Scope, type Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { SQLite, type SQLiteDriver } from '@kestack/std-toolkit/db/sqlite';
import {
  type LevelOf,
  OpfsSQLite,
  type SQLitePool,
} from '@kestack/std-toolkit/db/sqlite/opfs';
import { ESchema } from '@kestack/std-toolkit/eschema';
import type { Store } from '@kestack/std-toolkit/replica';
import type { Storage } from '@kestack/connect-host-contract';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { SqliteStore } from '@kestack/std-toolkit/replica/sqlite';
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
import { poolHere } from './pool.js';
import { measureTree } from './usage.js';

const list = OpfsSQLite.databases(['device'], {
  account: OpfsSQLite.each(['replica']),
});

export class Tree extends Context.Service<
  Tree,
  LevelOf<typeof list, SQLiteDriver>
>()('@kestack/connect-plugin/Tree') {
  static readonly list = list;
}

export const ROOT = 'connect-plugin';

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
  readonly store: (account: string) => Layer.Layer<Store>;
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

const once = <A>(make: (account: string) => A) => {
  const made = new Map<string, A>();
  return (account: string) => {
    let found = made.get(account);
    if (found === undefined) made.set(account, (found = make(account)));
    return found;
  };
};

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
      Layer.build(OpfsSQLite.under(Tree, ROOT, { pool, tidy: true })).pipe(
        Effect.scoped,
        Effect.andThen(forgetIndexedDB),
        Effect.asVoid,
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
    store: once((account) =>
      SqliteStore.make({
        pool,
        name: tree.account.at(account).nameOf('replica'),
      }),
    ),
    files: (account, host, reachable) => opfsFiles(account, host, reachable),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        yield* tree.account.keep(keep);
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, yield* lastAccount)) yield* remember(null);
      }),
    keepComputers: (account, keep) =>
      keepIn([...folderOf(account), 'computer'], keep),
    usage: measureTree(ROOT, pool),
  };
};

export const memoryDevice = (
  given?: Layer.Layer<Store>,
  keeps: 'here' | 'fake' | 'none' = 'here',
): Device => {
  let last: string | null = null;
  const stores = new Map<string, Layer.Layer<Store>>();
  const storeOf = (account: string) => {
    let found = stores.get(account);
    if (found === undefined)
      stores.set(
        account,
        (found = given ?? MemoryStore.make({ name: account })),
      );
    return found;
  };
  return {
    lastAccount: Effect.sync(() => last),
    tidy: Effect.void,
    remember: (account) => Effect.sync(() => void (last = account)),
    store: storeOf,
    files: (account, host, reachable) =>
      keeps === 'fake'
        ? memoryFiles()
        : keeps === 'none'
          ? unkeptFiles(host)
          : opfsFiles(account, host, reachable),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        for (const account of stores.keys())
          if (!keep.includes(account)) stores.delete(account);
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, last)) last = null;
      }),
    keepComputers: (account, keep) =>
      keepIn([...folderOf(account), 'computer'], keep),
    usage: Effect.map(measureTree(ROOT, null), (measured) => ({
      ...measured,
      accounts: [
        ...measured.accounts,
        ...[...stores.keys()]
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
