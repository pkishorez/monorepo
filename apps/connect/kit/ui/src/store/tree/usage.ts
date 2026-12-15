import { Effect } from 'effect';
import type { SQLitePool } from '@kestack/std-toolkit/db/sqlite/opfs';
import type { Usage } from '../../shared/index.js';
import { folderAt, ROOT_FOLDER } from './files.js';

const FILES = 'replica/';

const COMPUTER = /^computer\/([^/]+)\/(.+)\/@[^/]*$/;

const TABLES = 'SELECT id, path FROM replica_tables ORDER BY id';

const sizeOf = (id: number) =>
  `SELECT COUNT(*) AS rows, SUM(LENGTH(CAST(id AS BLOB)) + LENGTH(CAST(value AS BLOB))) AS bytes FROM "r${id}"`;

export const accountOf = (file: string): string | null =>
  file.startsWith(FILES) ? decodeURIComponent(file.slice(FILES.length)) : null;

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

const measureAccount = (pool: SQLitePool, file: string, tally: Tally) =>
  Effect.gen(function* () {
    const driver = pool.driver(file);
    tally.own += yield* pool.bytes(file);
    const newest = new Map<string, () => void>();
    for (const { id, path } of yield* driver.all(TABLES)) {
      const [, computer, name] = COMPUTER.exec(String(path)) ?? [];
      if (computer === undefined) continue;
      const [size] = yield* driver.all(sizeOf(Number(id)));
      const bytes = Number(size?.['bytes'] ?? 0);
      const at = computerOf(tally, decodeURIComponent(computer));
      tally.own -= bytes;
      at.rowBytes += bytes;
      newest.set(`${computer}/${name}`, () => {
        at.rows += Number(size?.['rows'] ?? 0);
      });
    }
    for (const count of newest.values()) count();
  }).pipe(Effect.ignore);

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
  device: string,
  pool: SQLitePool | null,
): Effect.Effect<Usage> =>
  Effect.gen(function* () {
    const accounts = new Map<string, Tally>();
    let deviceBytes = 0;
    if (pool !== null)
      for (const file of yield* pool.files.pipe(
        Effect.orElseSucceed(() => []),
      )) {
        const account = accountOf(file);
        if (account !== null)
          yield* measureAccount(pool, file, tallyOf(accounts, account));
        else if (file === device)
          deviceBytes += yield* pool
            .bytes(file)
            .pipe(Effect.orElseSucceed(() => 0));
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
