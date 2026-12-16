import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { Attention } from '@kestack/connect-plugin-contract/shared';
import { Agents } from '../../../../../services/agents/contract/index.ts';
import { Network } from '../../../../../services/network/contract/index.ts';
import { Pages } from '../../../../../services/pages/contract/index.ts';
import { Phone } from '../../../../../services/phone/contract/index.ts';
import { SharedLink } from '@kestack/connect-host-contract';
import {
  AccountListing,
  Computer,
  ComputerPlugin,
  LastTab,
  Plugin,
  Runner,
} from '../../../../../replica/index.ts';

export { Computer, ComputerPlugin, Plugin, Runner };

const PluginAt = { computer: Schema.String, plugin: Schema.String };

export const Change = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('TurnOn'),
    ...PluginAt,
    runner: Runner,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Install'),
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
    _tag: Schema.Literal('Update'),
    computer: Schema.String,
  }),
  Schema.Struct({
    _tag: Schema.Literal('RemovePlugin'),
    plugin: Schema.String,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Reorder'),
    computers: Schema.Array(Schema.String),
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

export const RememberedTab = Replica.query('Account.RememberedTab', {
  requires: { tabs: LastTab },
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }, { tabs }) =>
    (q) =>
      q.from({ remembered: tabs.at({ account }) }).findOne(),
});

export const Permissions = Schema.Struct({
  keys: Schema.optionalKey(Schema.Array(Schema.String)),
  agents: Schema.optionalKey(Schema.Boolean),
  files: Schema.optionalKey(Schema.Boolean),
  network: Schema.optionalKey(Schema.Boolean),
});
export type Permissions = typeof Permissions.Type;

export const COMPUTERS_TAB = 'computers';

export const SETTINGS_TAB = 'settings';

export const AccountShape = Actor.define('Account', {
  description:
    'Everything of one Account the Hub shows: its Computers, a tab per app on its list with the app’s own page, and Settings, kept on this browser so they show offline',
  requires: [
    Network,
    Phone,
    Pages,
    Agents,
    ...Replica.requires(AccountListing, LastTab),
  ],
  input: Schema.Struct({ id: Schema.String }),
  props: People,
  model: Schema.Struct({
    id: Schema.String,
    tab: Schema.NullOr(Schema.String),
    visited: Schema.Array(Schema.String),
    linked: Schema.Array(Schema.String),
    handed: Schema.Array(
      Schema.Struct({ link: SharedLink, plugin: Schema.String }),
    ),
    later: Schema.Array(Schema.String),
    filled: Schema.Array(Schema.String),
    attention: Schema.Array(Attention),
    seen: Schema.Array(Schema.String),
    chats: Schema.Array(
      Schema.Struct({ plugin: Schema.String, link: Schema.String }),
    ),
    computersAsked: Schema.Finite,
  }),
  data: {
    listing: AccountListing.data,
    tab: RememberedTab.data,
    online: { schema: Schema.Boolean, initial: true },
    local: { schema: Schema.Boolean, initial: false },
    shared: { schema: Schema.Array(SharedLink), initial: [] },
  },
  message: {
    TabFilled: { tab: Schema.String, fills: Schema.Boolean },
    ComputerSettingsAsked: {},
    LinkTaken: { link: Schema.String },
    AttentionHeard: {
      computer: Schema.String,
      attention: Schema.Array(Attention),
    },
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
