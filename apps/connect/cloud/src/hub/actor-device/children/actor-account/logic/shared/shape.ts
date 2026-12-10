import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginStatus } from '@kestack/connect-protocol/heartbeat';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Tabs } from '../../../../../services/tabs/contract/index.ts';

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
});
export type ComputerPlugin = typeof ComputerPlugin.Type;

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
  official: Schema.Boolean,
});
export type Plugin = typeof Plugin.Type;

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

export const COMPUTERS_TAB = 'computers';

export const SETTINGS_TAB = 'settings';

export const AccountShape = Actor.define('Account', {
  description:
    'Everything of one Account the Hub shows: its Computers, a tab per app on its list with the app’s own page, and Settings',
  requires: [Cloud, Tabs],
  input: Schema.Struct({ id: Schema.String }),
  props: People,
  model: Schema.Struct({
    id: Schema.String,
    tab: Schema.NullOr(Schema.String),
    visited: Schema.Array(Schema.String),
  }),
  state: {
    Loading: {},
    Unreachable: { reason: Schema.String },
    Listed: {
      computers: Schema.Array(Computer),
      plugins: Schema.Array(Plugin),
      stale: Schema.NullOr(Schema.String),
    },
  },
  message: {
    ComputersListed: {
      computers: Schema.Array(Computer),
      plugins: Schema.Array(Plugin),
    },
    CloudUnreachable: { reason: Schema.String },
    TabRemembered: { tab: Schema.NullOr(Schema.String) },
    TabChosen: Schema.Struct({ tab: Schema.String }).annotate({
      description:
        'Show a tab: computers, settings, or an app by plugin:<name>; an app’s page stays loaded once shown',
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
