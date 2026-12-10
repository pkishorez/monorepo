import { Effect } from 'effect';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import { folderAt, ROOT_FOLDER } from './files.js';

export interface ComputerUsage {
  readonly computer: string;
  readonly rows: number;
  readonly rowBytes: number;
  readonly fileBytes: number;
}

export interface AccountUsage {
  readonly account: string;
  readonly ownBytes: number;
  readonly computers: ReadonlyArray<ComputerUsage>;
}

export interface Usage {
  readonly accounts: ReadonlyArray<AccountUsage>;
  readonly deviceBytes: number;
}

export const usageBytes = (usage: Usage): number =>
  usage.accounts.reduce(
    (sum, account) => sum + accountBytes(account),
    usage.deviceBytes,
  );

export const accountBytes = (account: AccountUsage): number =>
  account.computers.reduce(
    (sum, computer) => sum + computer.rowBytes + computer.fileBytes,
    account.ownBytes,
  );

const SEPARATOR = '·';

interface Measured {
  readonly rows: number;
  readonly bytes: number;
}

const ROWS = `SELECT COUNT(*) AS rows FROM "%" WHERE _d = 0 AND _e <> 'ReplicaCursor' AND substr(_e, 1, 2) <> '__'`;

const TABLES = `SELECT name FROM sqlite_master WHERE type = 'table' AND substr(name, 1, 7) <> 'sqlite_'`;

const measureFile = (pool: SQLitePool, file: string) =>
  Effect.gen(function* () {
    const driver = pool.driver(file);
    const bytes = yield* pool.bytes(file);
    const tables = yield* driver.all(TABLES);
    let rows = 0;
    for (const { name } of tables) {
      const counted = yield* driver
        .all(ROWS.replace('%', String(name).replaceAll('"', '""')))
        .pipe(Effect.orElseSucceed(() => []));
      rows += Number(counted[0]?.['rows'] ?? 0);
    }
    return { rows, bytes } satisfies Measured;
  }).pipe(Effect.orElseSucceed((): Measured => ({ rows: 0, bytes: 0 })));

type Folder = FileSystemDirectoryHandle & {
  readonly entries: () => AsyncIterable<
    readonly [string, FileSystemDirectoryHandle | FileSystemFileHandle]
  >;
};

const sizeOfFolder = async (folder: FileSystemDirectoryHandle) => {
  let bytes = 0;
  for await (const [, entry] of (folder as Folder).entries())
    bytes +=
      entry.kind === 'file'
        ? (await (entry as FileSystemFileHandle).getFile()).size
        : await sizeOfFolder(entry as FileSystemDirectoryHandle);
  return bytes;
};

const foldersIn = async (folder: FileSystemDirectoryHandle) => {
  const found: Array<readonly [string, FileSystemDirectoryHandle]> = [];
  for await (const [name, entry] of (folder as Folder).entries())
    if (entry.kind === 'directory')
      found.push([name, entry as FileSystemDirectoryHandle]);
  return found;
};

type Place =
  | { readonly _tag: 'Device' }
  | { readonly _tag: 'Account'; readonly account: string }
  | {
      readonly _tag: 'Rows';
      readonly account: string;
      readonly computer: string;
    };

export const placeOf = (root: string, name: string): Place | null => {
  if (name === `${root}:device`) return { _tag: 'Device' };
  const under = `${root}:account:`;
  if (!name.startsWith(under)) return null;
  const rest = name.slice(under.length);
  const colon = rest.indexOf(':');
  if (colon <= 0) return null;
  const account = rest.slice(0, colon);
  const inside = rest.slice(colon + 1);
  const instance = inside.startsWith('replica/')
    ? inside.slice('replica/'.length)
    : '';
  const at = instance.indexOf(SEPARATOR);
  const computer = at === -1 ? '' : instance.slice(at + SEPARATOR.length);
  return computer === ''
    ? { _tag: 'Account', account }
    : { _tag: 'Rows', account, computer };
};

interface Tally {
  own: number;
  computers: Map<string, { rows: number; rowBytes: number; fileBytes: number }>;
}

const tallyOf = (accounts: Map<string, Tally>, account: string) => {
  let found = accounts.get(account);
  if (found === undefined)
    accounts.set(account, (found = { own: 0, computers: new Map() }));
  return found;
};

const computerOf = (tally: Tally, computer: string) => {
  let found = tally.computers.get(computer);
  if (found === undefined)
    tally.computers.set(
      computer,
      (found = { rows: 0, rowBytes: 0, fileBytes: 0 }),
    );
  return found;
};

const measureFolders = async (accounts: Map<string, Tally>) => {
  const folder = await Effect.runPromise(
    folderAt([ROOT_FOLDER, 'account'], false),
  );
  if (folder === null) return;
  for (const [account, accountFolder] of await foldersIn(folder)) {
    const tally = tallyOf(accounts, account);
    const computers = await accountFolder
      .getDirectoryHandle('computer')
      .catch(() => null);
    if (computers === null) continue;
    for (const [computer, kept] of await foldersIn(computers))
      computerOf(tally, computer).fileBytes += await sizeOfFolder(kept);
  }
};

export const measureTree = (
  root: string,
  pool: SQLitePool | null,
): Effect.Effect<Usage> =>
  Effect.gen(function* () {
    const accounts = new Map<string, Tally>();
    let deviceBytes = 0;
    const files =
      pool === null
        ? []
        : yield* pool.files.pipe(Effect.orElseSucceed(() => []));
    for (const file of [...files].sort()) {
      const place = placeOf(root, file);
      if (place === null || pool === null) continue;
      const { rows, bytes } = yield* measureFile(pool, file);
      if (place._tag === 'Device') deviceBytes += bytes;
      else if (place._tag === 'Account')
        tallyOf(accounts, place.account).own += bytes;
      else {
        const at = computerOf(tallyOf(accounts, place.account), place.computer);
        at.rows += rows;
        at.rowBytes += bytes;
      }
    }
    yield* Effect.promise(() =>
      measureFolders(accounts).catch(() => undefined),
    );
    return {
      deviceBytes,
      accounts: [...accounts].map(([account, tally]) => ({
        account,
        ownBytes: tally.own,
        computers: [...tally.computers].map(([computer, at]) => ({
          computer,
          ...at,
        })),
      })),
    };
  });
