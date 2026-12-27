import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Schema } from 'effect';
import type { RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import {
  ConnectNumbers,
  type Contract,
  type Contracts,
  Revisions,
  type Shipped,
  type Snapshot,
  Snapshots,
} from './schema.ts';

export const CONTRACTS_FOLDER = fileURLToPath(new URL('..', import.meta.url));
export const SNAPSHOT_FILE = 'contracts.json';
export const NUMBERS_FILE = 'connect.json';

const SHIPPED_TOGETHER = ['connect-server/for-connect-ui'];

export const revisionsFile = (name: string) => `src/${name}/revisions.json`;

const isGroup = (value: unknown): value is RpcGroup.RpcGroup<any> =>
  (typeof value === 'object' || typeof value === 'function') &&
  value !== null &&
  'requests' in value &&
  value.requests instanceof Map;

const readGroup = (file: string, module: object) => {
  const [group, ...others] = Object.values(module).filter(isGroup);
  if (group === undefined || others.length > 0)
    throw new Error(`${file} must export exactly one RpcGroup`);
  return group;
};

const readSource = async (name: string): Promise<Snapshot> => {
  const importFile = (file: string) =>
    import(pathToFileURL(join(CONTRACTS_FOLDER, 'src', name, file)).href);
  const contract = await importFile('contract.ts');
  const deprecated = await importFile('deprecated.ts');
  const address = contract.PATH ?? contract.HANDSHAKE;
  if (typeof address !== 'string')
    throw new Error(`${name}/contract.ts must export its PATH or HANDSHAKE`);
  return {
    address,
    calls: captureContract(readGroup(`${name}/contract.ts`, contract)),
    deprecated: captureContract(readGroup(`${name}/deprecated.ts`, deprecated)),
  };
};

export const parseRevisions = (text: string): Revisions =>
  Schema.decodeUnknownSync(Revisions)(JSON.parse(text));

export const parseSnapshots = (text: string): Snapshots =>
  Schema.decodeUnknownSync(Snapshots)(JSON.parse(text));

export const parseNumbers = (text: string): ConnectNumbers =>
  Schema.decodeUnknownSync(ConnectNumbers)(JSON.parse(text));

const readRevisions = (name: string, folder: string): Revisions => {
  const file = join(folder, revisionsFile(name));
  if (!existsSync(file)) return [];
  try {
    return parseRevisions(readFileSync(file, 'utf8'));
  } catch (cause) {
    throw new Error(
      `${name}/revisions.json cannot be read. Delete it, and generate it again`,
      { cause },
    );
  }
};

export const readContracts = async (): Promise<Contracts> => {
  const names = globSync('src/*/*/contract.ts', { cwd: CONTRACTS_FOLDER })
    .map((file) => dirname(file).replace(/^src\//, ''))
    .filter((name) => !SHIPPED_TOGETHER.includes(name))
    .sort();
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        {
          ...(await readSource(name)),
          revisions: readRevisions(name, CONTRACTS_FOLDER),
        },
      ]),
    ),
  );
};

const written = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

const snapshotOf = ({ address, calls, deprecated }: Contract): Snapshot => ({
  address,
  calls,
  deprecated,
});

const filesFor = ({
  contracts,
  numbers,
}: Shipped): Readonly<Record<string, string>> => ({
  [SNAPSHOT_FILE]: written(
    Object.fromEntries(
      Object.entries(contracts).map(([name, contract]) => [
        name,
        snapshotOf(contract),
      ]),
    ),
  ),
  [NUMBERS_FILE]: written(numbers),
  ...Object.fromEntries(
    Object.entries(contracts).map(([name, { revisions }]) => [
      revisionsFile(name),
      written(revisions),
    ]),
  ),
});

export const outdatedFiles = (
  shipped: Shipped,
  folder: string = CONTRACTS_FOLDER,
): readonly string[] =>
  Object.entries(filesFor(shipped))
    .filter(([file, text]) => {
      const path = join(folder, file);
      return !existsSync(path) || readFileSync(path, 'utf8') !== text;
    })
    .map(([file]) => file);

export const writeFiles = (
  shipped: Shipped,
  folder: string = CONTRACTS_FOLDER,
): void => {
  for (const [file, text] of Object.entries(filesFor(shipped)))
    writeFileSync(join(folder, file), text);
};
