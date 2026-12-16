import { Effect, Schema, Stream } from 'effect';
import { PluginStatus } from '@kestack/connect-plugin-contract/shared';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { Accounts } from '../services/accounts/contract/index.ts';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Network } from '../services/network/contract/index.ts';
import { AccountGroup } from './groups.ts';

export const Runner = Schema.Literals(['process', 'docker']);
export type Runner = typeof Runner.Type;

export const ComputerPlugin = Schema.Struct({
  plugin: Schema.String,
  title: Schema.NullOr(Schema.String),
  on: Schema.Boolean,
  runner: Runner,
  running: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
  update: Schema.NullOr(Schema.String),
  takesLinks: Schema.Boolean,
  version: Schema.NullOr(Schema.String),
});
export type ComputerPlugin = typeof ComputerPlugin.Type;

export const Behind = Schema.Struct({
  cli: Schema.NullOr(Schema.String),
  plugins: Schema.Array(Schema.String),
  required: Schema.Boolean,
  requiredPlugins: Schema.Array(Schema.String),
});
export type Behind = typeof Behind.Type;

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reported: Schema.String,
  kind: Schema.NullOr(Schema.Literals(['mac', 'linux', 'windows'])),
  online: Schema.Boolean,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  behind: Schema.optionalKey(Behind),
  plugins: Schema.Array(ComputerPlugin),
});
export type Computer = typeof Computer.Type;

export const Plugin = Schema.Struct({
  name: Schema.String,
  source: Schema.String,
  kind: Schema.Literals(['official', 'local', 'other']),
});
export type Plugin = typeof Plugin.Type;

const signedInAs = (account: string) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const accounts = yield* Accounts;
      const network = yield* Network;
      return Stream.zipLatestAll(accounts.state, network.online).pipe(
        Stream.map(
          ([state, online]) =>
            online && state._tag === 'SignedIn' && state.active.id === account,
        ),
      );
    }),
  );

const listed = (account: string) =>
  Stream.unwrap(Effect.map(Cloud, (cloud) => cloud.listing(account))).pipe(
    Stream.mapEffect((listing) =>
      listing._tag === 'Listed'
        ? Effect.succeed([
            { computers: listing.computers, plugins: listing.plugins },
          ])
        : Effect.fail(listing.reason),
    ),
  );

export const AccountListing = Replica.single('listing', {
  group: AccountGroup,
  schema: Schema.Struct({
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  }),
  gate: ({ account }) => signedInAs(account),
  sync: ({ account }) => Sync.snapshot({ subscribe: () => listed(account) }),
});
