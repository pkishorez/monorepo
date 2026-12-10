import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginStatus } from '@kestack/connect-protocol/heartbeat';
import { Computers } from '../../../../../services/computers/contract/index.ts';
import { Tabs } from '../../../../../services/tabs/contract/index.ts';

export const Runner = Schema.Literals(['process', 'docker']);
export type Runner = typeof Runner.Type;

export const Plugin = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
});
export type Plugin = typeof Plugin.Type;

export const Computer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reported: Schema.String,
  online: Schema.Boolean,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  plugins: Schema.Array(Plugin),
});
export type Computer = typeof Computer.Type;

export const CollectionPlugin = Schema.Struct({
  name: Schema.String,
  title: Schema.String,
  about: Schema.String,
  hash: Schema.String,
  line: Schema.String,
  minCli: Schema.String,
  owner: Schema.NullOr(Schema.String),
});
export type CollectionPlugin = typeof CollectionPlugin.Type;

const PluginAt = {
  computer: Schema.String,
  plugin: Schema.String,
};

export const Change = Schema.Union([
  Schema.Struct({
    _tag: Schema.Literal('TurnOn'),
    ...PluginAt,
    runner: Runner,
  }),
  Schema.Struct({ _tag: Schema.Literal('Stop'), ...PluginAt }),
  Schema.Struct({ _tag: Schema.Literal('Start'), ...PluginAt }),
  Schema.Struct({ _tag: Schema.Literal('TurnOff'), ...PluginAt }),
  Schema.Struct({
    _tag: Schema.Literal('Rename'),
    computer: Schema.String,
    displayName: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({ _tag: Schema.Literal('Remove'), computer: Schema.String }),
  Schema.Struct({ _tag: Schema.Literal('Delete'), plugin: Schema.String }),
]);
export type Change = typeof Change.Type;

export const Write = Schema.Struct({
  id: Schema.String,
  change: Change,
  phase: Schema.Literals(['pending', 'sent', 'failed']),
  reason: Schema.NullOr(Schema.String),
  seen: Schema.Finite,
});
export type Write = typeof Write.Type;

export const Person = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  email: Schema.String,
  image: Schema.NullOr(Schema.String),
});
export type Person = typeof Person.Type;

export const COMPUTERS_TAB = 'computers';

export const HUB_TAB = 'hub';

export const SettingsTab = Schema.Literals([COMPUTERS_TAB, HUB_TAB]);
export type SettingsTab = typeof SettingsTab.Type;

export const AccountShape = Actor.define('Account', {
  description:
    'Everything of one Account the Hub shows: its Computers with the Plugins each runs, a tab per Plugin in use with its page, the changes made to them, and which build of the Hub and of each Plugin it is on',
  requires: [Computers, Tabs],
  input: Schema.Struct({ id: Schema.String }),
  props: {
    active: Person,
    others: Schema.Array(Person),
    busy: Schema.NullOr(Schema.String),
    switching: Schema.NullOr(
      Schema.Struct({ id: Schema.String, shown: Schema.Boolean }),
    ),
    failed: Schema.NullOr(Schema.String),
  },
  model: Schema.Struct({
    id: Schema.String,
    tab: Schema.NullOr(Schema.String),
    settings: SettingsTab,
    visited: Schema.Array(Schema.String),
  }),
  state: {
    Loading: {},
    Onboarding: {},
    Connected: {
      computers: Schema.Array(Computer),
      collection: Schema.Array(CollectionPlugin),
      writes: Schema.Array(Write),
      stale: Schema.NullOr(Schema.String),
    },
    Unreachable: { reason: Schema.String },
  },
  message: {
    ComputersListed: {
      computers: Schema.Array(Computer),
      collection: Schema.Array(CollectionPlugin),
    },
    ComputersUnreachable: { reason: Schema.String },
    TabRemembered: { tab: Schema.NullOr(Schema.String) },
    TabChosen: Schema.Struct({ tab: Schema.String }).annotate({
      description:
        'Show a tab: a Plugin in use, by plugin:<name>, or one of the settings tab’s two, computers or hub; a Plugin’s page stays loaded once shown',
    }),
    ChangeChosen: Schema.Struct({ change: Change }).annotate({
      description:
        'Change a Computer or its Plugins: turn one on with its Runner (again, to change its Runner), stop, start or turn one off, rename the Computer or remove it; or delete one of Yours from the Collection, which stops it on every Computer. Shown at once, and taken back with why if Cloud refuses it',
    }),
    ChangeEnded: { id: Schema.String, reason: Schema.NullOr(Schema.String) },
    FailureDismissed: Schema.Struct({ id: Schema.String }).annotate({
      description: 'Put away why a change failed, by the id of its write',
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
