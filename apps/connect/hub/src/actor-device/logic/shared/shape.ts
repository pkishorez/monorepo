import { Effect, Schema, Stream } from 'effect';
import { PluginStatus } from '@kestack/connect-plugin-contract/shared';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Replica, Store, wholeList } from '@kestack/std-toolkit/replica';
import { Replica as Kept } from '@kestack/replica-toolkit';
import { Accounts } from '../../../services/accounts/contract/index.ts';
import { Agents } from '../../../services/agents/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Databases } from '../../../services/databases/contract/index.ts';
import { Phone } from '../../../services/phone/contract/index.ts';
import { Page, Router } from '@kestack/kabuki/routing';
import { Network } from '../../../services/network/contract/index.ts';
import { Pages } from '../../../services/pages/contract/index.ts';

export const Runner = Schema.Literals(['process', 'docker']);
export type Runner = typeof Runner.Type;

const ComputerPluginV1 = Schema.Struct({
  plugin: Schema.String,
  title: Schema.NullOr(Schema.String),
  on: Schema.Boolean,
  runner: Runner,
  running: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
  update: Schema.NullOr(Schema.String),
});

const ComputerPluginV2 = Schema.Struct({
  ...ComputerPluginV1.fields,
  takesLinks: Schema.Boolean,
});

export const ComputerPlugin = Schema.Struct({
  ...ComputerPluginV2.fields,
  version: Schema.NullOr(Schema.String),
});
export type ComputerPlugin = typeof ComputerPlugin.Type;

export const ComputerRow = EntityESchema.make('Computer', 'id', {
  name: Schema.String,
  reported: Schema.String,
  kind: Schema.NullOr(Schema.Literals(['mac', 'linux', 'windows'])),
  online: Schema.Boolean,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  plugins: Schema.Array(ComputerPluginV1),
  order: Schema.Finite,
})
  .evolve('v2', { plugins: Schema.Array(ComputerPluginV2) }, (v1) => ({
    ...v1,
    plugins: v1.plugins.map((plugin) => ({ ...plugin, takesLinks: false })),
  }))
  .evolve('v3', { plugins: Schema.Array(ComputerPlugin) }, (v2) => ({
    ...v2,
    plugins: v2.plugins.map((plugin) => ({ ...plugin, version: null })),
  }))
  .build();

export const PluginKind = Schema.Literals(['official', 'local', 'other']);
export type PluginKind = typeof PluginKind.Type;

export const PluginRow = EntityESchema.make('Plugin', 'name', {
  source: Schema.String,
  order: Schema.Finite,
})
  .evolve('v2', { kind: PluginKind }, (v1) => ({
    ...v1,
    kind: v1.name.startsWith('local-')
      ? ('local' as const)
      : ('other' as const),
  }))
  .build();

export const TabRow = EntityESchema.make('Tab', 'id', {
  tab: Schema.String,
}).build();

export const AcceptedRow = EntityESchema.make('Accepted', 'plugin', {
  keys: Schema.Array(Schema.String),
  agents: Schema.Boolean,
  files: Schema.Boolean,
  network: Schema.Boolean,
}).build();

const Grouping = Schema.Literals(['app', 'computer']);

export const GroupingRow = EntityESchema.make('Grouping', 'id', {
  by: Grouping,
}).build();

const listedFor = (account: string) =>
  Stream.unwrap(
    Effect.map(Cloud, (cloud) =>
      cloud
        .listing(account)
        .pipe(
          Stream.mapEffect((listing) =>
            listing._tag === 'Listed'
              ? Effect.succeed(listing)
              : Effect.fail(listing.reason),
          ),
        ),
    ),
  );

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

export const RootGroup = Kept.root();

export const AccountGroup = RootGroup.child('account');

export const Listing = Replica.make('listing', {
  key: Schema.String,
  gate: ({ key }) => signedInAs(key),
  collections: {
    computers: {
      schema: ComputerRow,
      sync: wholeList({
        schema: ComputerRow,
        read: ({ key }) =>
          listedFor(key).pipe(
            Stream.map(({ computers }) =>
              computers.map((computer, order) => ({ ...computer, order })),
            ),
          ),
      }),
    },
    plugins: {
      schema: PluginRow,
      sync: wholeList({
        schema: PluginRow,
        read: ({ key }) =>
          listedFor(key).pipe(
            Stream.map(({ plugins }) =>
              plugins.map((plugin, order) => ({ ...plugin, order })),
            ),
          ),
      }),
    },
    tab: { schema: TabRow },
    grouping: { schema: GroupingRow },
    accepted: { schema: AcceptedRow },
  },
});

export const Who = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type Who = typeof Who.Type;

export const Failure = Schema.Struct({
  action: Schema.Literals(['google', 'switch']),
  reason: Schema.String,
});
export type Failure = typeof Failure.Type;

export const DeviceShape = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  requires: [
    Accounts,
    Network,
    Databases,
    Pages,
    Cloud,
    Store,
    Phone,
    Agents,
    ...Kept.requires(RootGroup),
  ],
  data: {
    online: { schema: Schema.Boolean, initial: true },
  },
  state: {
    Checking: {},
    SigningIn: {
      accounts: Schema.Array(Who),
      busy: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Failure),
    },
    SignedIn: {
      active: Who,
      verified: Schema.Boolean,
      others: Schema.Array(Who),
      busy: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Failure),
    },
  },
  message: {
    AccountsChanged: {
      active: Schema.NullOr(Who),
      verified: Schema.Boolean,
      others: Schema.NullOr(Schema.Array(Who)),
    },
    GoogleChosen: Schema.Struct({}).annotate({
      description:
        "Sign in with Google, or add another Account while signed in, leaving for Google's own page and coming back to the same URL",
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make another Account signed in on this browser the active one, by its id from state.accounts or state.others',
    }),
    SignOutChosen: Schema.Struct({}).annotate({
      description:
        'Sign the active Account out of this browser; any other Account signed in here stays',
    }),
    SignOutAllChosen: Schema.Struct({}).annotate({
      description: 'Sign every Account signed in here out of this browser',
    }),
    SignInEnded: { failed: Schema.NullOr(Failure) },
    SignOutEnded: {},
  },
});

export const router = Router.define(DeviceShape, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});
