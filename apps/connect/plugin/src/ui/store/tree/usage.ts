import { Effect } from 'effect';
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

const CURSOR = 'ReplicaCursor';

const SEPARATOR = '·';

const encoder = new TextEncoder();

export const sizeOf = (value: unknown): number => {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') return encoder.encode(value).byteLength;
  if (typeof value === 'number' || typeof value === 'bigint') return 8;
  if (typeof value === 'boolean') return 4;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value.size;
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  if (value instanceof Date) return 8;
  if (Array.isArray(value))
    return value.reduce<number>((sum, each) => sum + sizeOf(each), 0);
  if (typeof value === 'object')
    return Object.entries(value).reduce(
      (sum, [key, each]) => sum + sizeOf(key) + sizeOf(each),
      0,
    );
  return 0;
};

const isRow = (value: unknown) => {
  if (typeof value !== 'object' || value === null) return false;
  const { _e, _d } = value as { readonly _e?: unknown; readonly _d?: unknown };
  return (
    typeof _e === 'string' &&
    _e !== CURSOR &&
    !_e.startsWith('__') &&
    _d !== true
  );
};

interface Measured {
  readonly rows: number;
  readonly bytes: number;
}

const NOTHING: Measured = { rows: 0, bytes: 0 };

const measureDatabase = (factory: IDBFactory, name: string) =>
  new Promise<Measured>((resolve) => {
    const request = factory.open(name);
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => resolve(NOTHING);
    request.onblocked = () => resolve(NOTHING);
    request.onsuccess = () => {
      const database = request.result;
      const stores = Array.from(database.objectStoreNames);
      if (stores.length === 0) {
        database.close();
        resolve(NOTHING);
        return;
      }
      let rows = 0;
      let bytes = 0;
      const transaction = database.transaction(stores, 'readonly');
      for (const store of stores) {
        const cursor = transaction.objectStore(store).openCursor();
        cursor.onsuccess = () => {
          const at = cursor.result;
          if (at === null) return;
          bytes += sizeOf(at.key) + sizeOf(at.value);
          if (isRow(at.value)) rows += 1;
          at.continue();
        };
      }
      const done = (measured: Measured) => {
        database.close();
        resolve(measured);
      };
      transaction.oncomplete = () => done({ rows, bytes });
      transaction.onerror = () => done({ rows, bytes });
      transaction.onabort = () => done({ rows, bytes });
    };
  });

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
      readonly _tag: 'Rows' | 'Files';
      readonly account: string;
      readonly computer: string;
    };

const FILES = /^computer:(.+):files$/;

export const placeOf = (root: string, name: string): Place | null => {
  if (name === `${root}:device`) return { _tag: 'Device' };
  const under = `${root}:account:`;
  if (!name.startsWith(under)) return null;
  const rest = name.slice(under.length);
  const colon = rest.indexOf(':');
  if (colon <= 0) return null;
  const account = rest.slice(0, colon);
  const inside = rest.slice(colon + 1);
  const files = FILES.exec(inside);
  if (files !== null) return { _tag: 'Files', account, computer: files[1]! };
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

const namesIn = async (factory: IDBFactory, root: string) =>
  typeof factory.databases !== 'function'
    ? []
    : (await factory.databases()).flatMap(({ name }) =>
        name === undefined || !name.startsWith(`${root}:`) ? [] : [name],
      );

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
  factory: IDBFactory | undefined,
): Effect.Effect<Usage> =>
  Effect.promise(async () => {
    const accounts = new Map<string, Tally>();
    let deviceBytes = 0;
    if (factory !== undefined)
      for (const name of (
        await namesIn(factory, root).catch(() => [])
      ).sort()) {
        const place = placeOf(root, name);
        if (place === null) continue;
        const { rows, bytes } = await measureDatabase(factory, name);
        if (place._tag === 'Device') deviceBytes += bytes;
        else if (place._tag === 'Account')
          tallyOf(accounts, place.account).own += bytes;
        else {
          const at = computerOf(
            tallyOf(accounts, place.account),
            place.computer,
          );
          if (place._tag === 'Rows') {
            at.rows += rows;
            at.rowBytes += bytes;
          } else at.fileBytes += bytes;
        }
      }
    await measureFolders(accounts).catch(() => undefined);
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
