import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import type { RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { type Contract, Contracts, Versions } from './schema.ts';

const SRC = new URL('../src/', import.meta.url);
const SNAPSHOT = new URL('../contracts.json', import.meta.url);

const versionsFile = (name: string) => new URL(`${name}/versions.json`, SRC);

const isGroup = (value: unknown): value is RpcGroup.RpcGroup<any> =>
  (typeof value === 'object' || typeof value === 'function') &&
  value !== null &&
  'requests' in value &&
  value.requests instanceof Map;

const readContract = async (
  name: string,
): Promise<Pick<Contract, 'address' | 'calls'>> => {
  const module = await import(new URL(`${name}/contract.ts`, SRC).href);
  const [group, ...others] = Object.values(module).filter(isGroup);
  if (group === undefined || others.length > 0)
    throw new Error(`${name}/contract.ts must export exactly one RpcGroup`);
  const address = module.PATH ?? module.HANDSHAKE;
  if (typeof address !== 'string')
    throw new Error(`${name}/contract.ts must export its PATH or HANDSHAKE`);
  return { address, calls: captureContract(group) };
};

const readVersions = (name: string): Versions => {
  if (!existsSync(versionsFile(name))) return [];
  try {
    return Schema.decodeUnknownSync(Versions)(
      JSON.parse(readFileSync(versionsFile(name), 'utf8')),
    );
  } catch (cause) {
    throw new Error(
      `${name}/versions.json cannot be read. Delete it, and generate it again`,
      { cause },
    );
  }
};

export const writeVersions = (name: string, versions: Versions): void =>
  writeFileSync(
    versionsFile(name),
    `${JSON.stringify(versions, null, 2)}
`,
  );

export const readSnapshot = (): Contracts | null => {
  if (!existsSync(SNAPSHOT)) return null;
  try {
    return Schema.decodeUnknownSync(Contracts)(
      JSON.parse(readFileSync(SNAPSHOT, 'utf8')),
    );
  } catch {
    return null;
  }
};

export const writeSnapshot = (contracts: Contracts): void =>
  writeFileSync(
    SNAPSHOT,
    `${JSON.stringify(contracts, null, 2)}
`,
  );

export const readContracts = async (): Promise<Contracts> => {
  const names = globSync('*/*/contract.ts', { cwd: fileURLToPath(SRC) })
    .map(dirname)
    .sort();
  return Object.fromEntries(
    await Promise.all(
      names.map(async (name) => [
        name,
        { versions: readVersions(name), ...(await readContract(name)) },
      ]),
    ),
  );
};
