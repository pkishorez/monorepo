import { Effect, Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Doors } from '../../../../../services/doors/contract/index.ts';
import { Network } from '../../../../../services/network/contract/index.ts';
import { Pages } from '../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../services/phone/contract/index.ts';
import { SharedLink } from '@kestack/connect-protocol/frame';
import {
  ComputerPlugin,
  Listing,
  Runner,
} from '../../../../logic/shared/index.ts';

export { ComputerPlugin, Runner };

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reported: Schema.String,
  kind: Schema.NullOr(Schema.Literals(['mac', 'linux', 'windows'])),
  online: Schema.Boolean,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  plugins: Schema.Array(ComputerPlugin),
});
export type Computer = typeof Computer.Type;

export const Plugin = Schema.Struct({
  name: Schema.String,
  source: Schema.String,
});
export type Plugin = typeof Plugin.Type;

export const Door = Schema.Struct({
  plugin: Schema.String,
  url: Schema.NullOr(Schema.String),
});
export type Door = typeof Door.Type;

export const pageDoors = {
  args: ({
    props,
  }: {
    readonly props: {
      readonly plugins: ReadonlyArray<{ readonly name: string }>;
    };
  }) => ({ plugins: props.plugins.map(({ name }) => name) }),
  read: ({
    args,
    set,
  }: {
    readonly args: { readonly plugins: ReadonlyArray<string> };
    readonly set: (doors: ReadonlyArray<Door>) => Effect.Effect<void>;
  }) =>
    Effect.flatMap(Pages, (pages) =>
      Effect.forEach(args.plugins, (plugin) =>
        Effect.map(pages.url(plugin), (url) => ({ plugin, url })),
      ),
    ).pipe(Effect.flatMap(set)),
};

const PluginAt = { computer: Schema.String, plugin: Schema.String };

export const Change = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('TurnOn'),
    ...PluginAt,
    runner: Runner,
  }),
  Schema.Struct({ _tag: Schema.Literal('TurnOff'), ...PluginAt }),
  Schema.Struct({ _tag: Schema.Literal('Stop'), ...PluginAt }),
  Schema.Struct({ _tag: Schema.Literal('Start'), ...PluginAt }),
  Schema.Struct({ _tag: Schema.Literal('Reload'), ...PluginAt }),
  Schema.Struct({
    _tag: Schema.Literal('Rename'),
    computer: Schema.String,
    displayName: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({
    _tag: Schema.Literal('RemoveComputer'),
    computer: Schema.String,
  }),
  Schema.Struct({
    _tag: Schema.Literal('RemovePlugin'),
    plugin: Schema.String,
  }),
]);
export type Change = typeof Change.Type;

export const Write = Schema.Struct({
  id: Schema.String,
  change: Change,
  failed: Schema.NullOr(Schema.String),
});
export type Write = typeof Write.Type;

export const Person = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type Person = typeof Person.Type;

export const People = {
  active: Person,
  others: Schema.Array(Person),
  busy: Schema.NullOr(Schema.String),
  switching: Schema.NullOr(
    Schema.Struct({ id: Schema.String, shown: Schema.Boolean }),
  ),
  failed: Schema.NullOr(Schema.String),
};

const Of = Schema.Struct({ account: Schema.String });

export const ListedComputers = Replica.read('Account.Computers', {
  uses: [Listing],
  args: Of,
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ computer: Listing.at(account).computers })
        .orderBy(({ computer }) => computer.order),
});

export const ListedPlugins = Replica.read('Account.Plugins', {
  uses: [Listing],
  args: Of,
  query:
    ({ account }) =>
    (q) =>
      q
        .from({ plugin: Listing.at(account).plugins })
        .orderBy(({ plugin }) => plugin.order),
});

export const LastTab = Replica.read('Account.Tab', {
  uses: [Listing],
  args: Of,
  query:
    ({ account }) =>
    (q) =>
      q.from({ tab: Listing.at(account).tab }),
});

export const COMPUTERS_TAB = 'computers';

export const SETTINGS_TAB = 'settings';

export const AccountShape = Actor.define('Account', {
  description:
    'Everything of one Account the Hub shows: its Computers, a tab per app on its list with the app’s own page, and Settings, kept on this browser so they show offline',
  requires: [Cloud, Listing, Doors, Network, Phone],
  input: Schema.Struct({ id: Schema.String }),
  props: People,
  model: Schema.Struct({
    id: Schema.String,
    tab: Schema.NullOr(Schema.String),
    visited: Schema.Array(Schema.String),
    linked: Schema.Array(Schema.String),
    later: Schema.Array(Schema.String),
    filled: Schema.Array(Schema.String),
    offline: Schema.Array(Schema.String),
  }),
  data: {
    computers: ListedComputers.result,
    plugins: ListedPlugins.result,
    tab: LastTab.result,
    doors: { schema: Schema.Array(Schema.String), initial: [] },
    online: { schema: Schema.Boolean, initial: true },
    shared: { schema: Schema.Array(SharedLink), initial: [] },
  },
  message: {
    CodeChecked: { plugin: Schema.String, kept: Schema.Boolean },
    TabFilled: { tab: Schema.String, fills: Schema.Boolean },
    TabChosen: Schema.Struct({ tab: Schema.String }).annotate({
      description:
        'Show a tab: computers, settings, or an app by plugin:<name>; an app’s page stays loaded once shown, and this browser remembers the tab',
    }),
    LinkAppChosen: Schema.Struct({
      link: Schema.String,
      plugin: Schema.String,
    }).annotate({
      description:
        'Give a link another app on the phone shared to Connect to one app that takes links, by the link’s id from data.shared and the app’s plugin name, and open that app’s tab',
    }),
    LinkPutOff: Schema.Struct({ link: Schema.String }).annotate({
      description:
        'Close the “Open in…” sheet for a shared link without choosing an app; the link waits until Connect opens again',
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make another Account signed in on this browser the active one, by its id from props.others',
    }),
    GoogleChosen: Schema.Struct({}).annotate({
      description: 'Add another Account, leaving for Google’s own page',
    }),
    SignOutChosen: Schema.Struct({}).annotate({
      description: 'Sign this Account out of this browser',
    }),
    SignOutAllChosen: Schema.Struct({}).annotate({
      description: 'Sign every Account out of this browser',
    }),
  },
  emits: {
    AccountChosen: { id: Schema.String },
    GoogleChosen: {},
    SignOutChosen: {},
    SignOutAllChosen: {},
  },
});
