import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CloudForHub } from '@kestack/connect-v2-cloud-contract/hub';
import { CloudForLauncher } from '@kestack/connect-v2-cloud-contract/launcher';
import { CloudForServer } from '@kestack/connect-v2-cloud-contract/server';
import { HubHost } from '@kestack/connect-v2-hub-contract/host';
import { LauncherForServer } from '@kestack/connect-v2-launcher-contract/server';
import { ServerHost } from '@kestack/connect-v2-server-contract/host';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { Schema } from 'effect';
import { type Contracts, ReleaseLog, type Releases } from './release.js';

const FOLDER = new URL('../releases/', import.meta.url);

const CONTRACTS: Readonly<Record<string, Contracts>> = {
  'cloud-launcher': { launcher: captureContract(CloudForLauncher) },
  'cloud-connect': {
    server: captureContract(CloudForServer),
    hub: captureContract(CloudForHub),
  },
  launcher: { server: captureContract(LauncherForServer) },
  connect: {
    server: captureContract(ServerHost),
    hub: captureContract(HubHost),
  },
};

const read = Schema.decodeUnknownSync(Schema.fromJsonString(ReleaseLog));

const fileOf = (name: string) => new URL(`${name}.json`, FOLDER);

const logOf = (name: string): ReleaseLog =>
  existsSync(fileOf(name)) ? read(readFileSync(fileOf(name), 'utf8')) : [];

export const readCheckout = (): Releases => {
  const released = existsSync(FOLDER)
    ? readdirSync(FOLDER).map((file) => file.replace(/\.json$/, ''))
    : [];
  const names = [...new Set([...Object.keys(CONTRACTS), ...released])];
  return Object.fromEntries(
    names.map((name) => [
      name,
      { releases: logOf(name), contracts: CONTRACTS[name] ?? {} },
    ]),
  );
};

export const writeLog = (name: string, log: ReleaseLog) =>
  writeFileSync(fileOf(name), `${JSON.stringify(log, null, 2)}\n`);
