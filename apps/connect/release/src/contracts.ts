import { Schema } from 'effect';
import { CloudForConnectServer } from '@kestack/connect-contracts/cloud/for-connect-server';
import { CloudForConnectUi } from '@kestack/connect-contracts/cloud/for-connect-ui';
import { CloudForLauncher } from '@kestack/connect-contracts/cloud/for-launcher';
import { ConnectServerForAppServer } from '@kestack/connect-contracts/connect-server/for-app-server';
import { ConnectServerForConnectUi } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { ConnectUiForAppUi } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { LauncherForConnectServer } from '@kestack/connect-contracts/launcher/for-connect-server';
import {
  captureContract,
  ContractSnapshot,
} from '@kestack/rpc-toolkit/snapshot';
import cloudForConnectServer from '../releases/cloud/for-connect-server.json' with { type: 'json' };
import cloudForConnectUi from '../releases/cloud/for-connect-ui.json' with { type: 'json' };
import cloudForLauncher from '../releases/cloud/for-launcher.json' with { type: 'json' };
import connectServerForAppServer from '../releases/connect-server/for-app-server.json' with { type: 'json' };
import connectServerForConnectUi from '../releases/connect-server/for-connect-ui.json' with { type: 'json' };
import connectUiForAppUi from '../releases/connect-ui/for-app-ui.json' with { type: 'json' };
import launcherForConnectServer from '../releases/launcher/for-connect-server.json' with { type: 'json' };

const Version = Schema.String.check(Schema.isPattern(/^\d+\.\d+$/));

export const Release = Schema.Struct({
  version: Version,
  date: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
  why: Schema.NonEmptyString,
  changes: Schema.Array(Schema.NonEmptyString),
  fingerprint: Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/)),
});
export type Release = typeof Release.Type;

export const Live = Schema.Record(
  Schema.String,
  Schema.Struct({ version: Version, calls: ContractSnapshot }),
);
export type Live = typeof Live.Type;

export interface Contract {
  readonly calls: ContractSnapshot;
  readonly releases: ReadonlyArray<Release>;
}

const contract = (
  group: Parameters<typeof captureContract>[0],
  releases: unknown,
): Contract => ({
  calls: captureContract(group),
  releases: Schema.decodeUnknownSync(Schema.Array(Release))(releases),
});

export const contracts: Readonly<Record<string, Contract>> = {
  'cloud/for-launcher': contract(CloudForLauncher, cloudForLauncher),
  'cloud/for-connect-server': contract(
    CloudForConnectServer,
    cloudForConnectServer,
  ),
  'cloud/for-connect-ui': contract(CloudForConnectUi, cloudForConnectUi),
  'launcher/for-connect-server': contract(
    LauncherForConnectServer,
    launcherForConnectServer,
  ),
  'connect-server/for-connect-ui': contract(
    ConnectServerForConnectUi,
    connectServerForConnectUi,
  ),
  'connect-server/for-app-server': contract(
    ConnectServerForAppServer,
    connectServerForAppServer,
  ),
  'connect-ui/for-app-ui': contract(ConnectUiForAppUi, connectUiForAppUi),
};

export const latestOf = (all: Readonly<Record<string, Contract>>): Live =>
  Object.fromEntries(
    Object.entries(all).flatMap(([name, { calls, releases }]) => {
      const version = releases.at(-1)?.version;
      return version === undefined ? [] : [[name, { version, calls }]];
    }),
  );
