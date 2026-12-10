import { Context, Effect, Layer, Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import {
  IDB,
  type IDBConnection,
  type IDBLevel,
} from '@kestack/std-toolkit/db/idb';
import { ESchema } from '@kestack/std-toolkit/eschema';
import type { Store } from '@kestack/std-toolkit/replica';
import { IdbStore } from '@kestack/std-toolkit/replica/idb';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { type FilesService, folderAt, keepIn, ROOT_FOLDER } from './files.js';
import { measureTree, type Usage } from './usage.js';

const list = IDB.databases(['device'], {
  account: IDB.each(['replica'], {
    computer: IDB.each(['files']),
  }),
});

export class Tree extends Context.Service<Tree, IDBLevel<typeof list>>()(
  '@kestack/connect-plugin/Tree',
) {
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

export interface Device {
  readonly lastAccount: Effect.Effect<string | null>;
  readonly remember: (account: string | null) => Effect.Effect<void>;
  readonly store: (account: string) => Layer.Layer<Store>;
  readonly files: (account: string) => FilesService;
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
  database: (computer: string) => IDBConnection | null,
): FilesService => ({
  at: (computer) => ({
    directory: folderAt(folderOf(account, computer), true),
    database: database(computer),
  }),
});

const forget = (keep: ReadonlyArray<string>, last: string | null) =>
  last !== null && !keep.includes(last);

export const idbDevice = (indexedDB?: IDBFactory): Device => {
  const tree = Effect.runSync(
    Effect.scoped(
      Layer.build(
        IDB.under(Tree, ROOT, indexedDB === undefined ? {} : { indexedDB }),
      ),
    ).pipe(Effect.map(Context.get(Tree))),
  );
  const tidied = Effect.runSync(
    Effect.cached(
      Layer.build(
        IDB.under(Tree, ROOT, {
          tidy: true,
          ...(indexedDB === undefined ? {} : { indexedDB }),
        }),
      ).pipe(Effect.scoped, Effect.asVoid),
    ),
  );
  const device = IDB.bind(deviceTable, {
    database: tree.database('device'),
    mode: 'disposable',
  }).layer;
  const lastAccount = Effect.flatMap(tidied, () =>
    deviceTable.lastAccount.get(),
  ).pipe(
    Effect.map(({ value }) => value.account),
    Effect.provide(device),
    Effect.orElseSucceed(() => null),
  );
  const remember = (account: string | null) =>
    deviceTable.lastAccount
      .put({ account })
      .pipe(Effect.provide(device), Effect.ignore);
  return {
    lastAccount,
    remember,
    store: once((account) =>
      IdbStore.make({ name: tree.account.at(account).nameOf('replica') }),
    ),
    files: (account) =>
      opfsFiles(account, (computer) =>
        tree.account.at(account).computer.at(computer).database('files'),
      ),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        yield* tree.account.keep(keep);
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, yield* lastAccount)) yield* remember(null);
      }),
    keepComputers: (account, keep) =>
      Effect.gen(function* () {
        yield* tree.account.at(account).computer.keep(keep);
        yield* keepIn([...folderOf(account), 'computer'], keep);
      }),
    usage: measureTree(ROOT, indexedDB ?? globalThis.indexedDB),
  };
};

export const memoryDevice = (given?: Layer.Layer<Store>): Device => {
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
    remember: (account) => Effect.sync(() => void (last = account)),
    store: storeOf,
    files: (account) => opfsFiles(account, () => null),
    keepAccounts: (keep) =>
      Effect.gen(function* () {
        for (const account of stores.keys())
          if (!keep.includes(account)) stores.delete(account);
        yield* keepIn([ROOT_FOLDER, 'account'], keep);
        if (forget(keep, last)) last = null;
      }),
    keepComputers: (account, keep) =>
      keepIn([...folderOf(account), 'computer'], keep),
    usage: Effect.map(measureTree(ROOT, undefined), (measured) => ({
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

export const deviceHere = (): Device =>
  globalThis.indexedDB === undefined ? memoryDevice() : idbDevice();
