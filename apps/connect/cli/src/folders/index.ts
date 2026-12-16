import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { hostname } from 'node:os';
import { posix } from 'node:path';
import { basesOf, type Where } from '../launcher/index.mjs';

const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

const MOST_SOCKET = 103;

const PIPES = '\\\\.\\pipe\\';

export class FolderError extends Error {}

export const checkName = (name: string) => {
  if (!NAME.test(name))
    throw new FolderError(
      `"${name}" is not a Computer name: use lowercase letters, digits and dashes, 63 at most`,
    );
};

const socketsOf = (base: ReturnType<typeof basesOf>, name: string) => {
  const short = createHash('sha256').update(name).digest('hex').slice(0, 8);
  if (base.runtime === null)
    return {
      folder: null,
      control: `${PIPES}kestack-${short}-connect`,
      computer: `${PIPES}kestack-${short}-computer`,
    };
  const folder = posix.join(base.runtime, short);
  const control = posix.join(folder, 'connect.sock');
  if (Buffer.byteLength(control) > MOST_SOCKET)
    throw new FolderError(
      `Socket paths under ${base.runtime} would be longer than ${MOST_SOCKET} bytes: set XDG_RUNTIME_DIR to a shorter folder`,
    );
  return { folder, control, computer: posix.join(folder, 'computer.sock') };
};

export const computerFolders = (name: string, where: Where = {}) => {
  checkName(name);
  const base = basesOf(where);
  const home = base.join(base.data, name);
  return {
    name,
    home,
    db: base.join(home, 'ke-connect.db'),
    backups: base.join(home, 'backups'),
    log: base.join(home, 'connect.log'),
    plugins: base.join(home, 'plugins'),
    cache: base.cache,
    downloads: base.join(base.cache, 'downloads'),
    sockets: socketsOf(base, name),
  };
};

export const computerNames = (where: Where = {}): ReadonlyArray<string> => {
  const { data } = basesOf(where);
  return existsSync(data)
    ? readdirSync(data, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && NAME.test(entry.name))
        .map((entry) => entry.name)
        .sort()
    : [];
};

export const createFolders = (paths: ReadonlyArray<string | null>) => {
  for (const path of paths) {
    if (path === null) continue;
    mkdirSync(path, { recursive: true, mode: 0o700 });
    if (process.platform !== 'win32') chmodSync(path, 0o700);
  }
};

export const hostName = () => hostname().split('.')[0] || hostname();

export const computerName = (name: string) =>
  name === 'main' ? hostName() : `${hostName()} (${name})`;

export type ComputerFolders = ReturnType<typeof computerFolders>;
export type { Where };
