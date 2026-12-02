import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Page, Router } from '@kestack/kabuki/routing';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Copies } from '../../../services/copies/contract/index.ts';
import { Network } from '../../../services/network/contract/index.ts';
import { Reach } from '../../../services/reach/contract/index.ts';
import { Sandboxes } from '../../../services/sandboxes/contract/index.ts';
import { Store } from '@kestack/std-toolkit/replica';
import { pluginPages } from './plugins.ts';
import { Saved, SavedComputers, SavedPlugins } from './replica.ts';
import { Who } from './saved.ts';

export const StartPage = Page.define({
  description:
    'Where Connect opens: it moves on at once to the first Plugin in use, or to Computers when none is.',
  path: '/',
  metadata: { title: 'Connect' },
});

export const ComputersPage = Page.define({
  path: '/computers',
  metadata: { title: 'Computers · Connect' },
});

export const ComputerPage = Page.define({
  path: '/computers/:id',
  params: { id: Schema.String },
  metadata: { title: 'Computer · Connect' },
});

export const StatusPage = Page.define({
  path: '/computers/:id/plugins/:plugin/:instance',
  params: {
    id: Schema.String,
    plugin: Schema.String,
    instance: Schema.String,
  },
  metadata: ({ plugin, instance }) => ({
    title: `${plugin}/${instance} · Connect`,
  }),
});

export const CustomsPage = Page.define({
  description: 'Every Custom Plugin on the Account’s Computers.',
  path: '/custom',
  metadata: { title: 'Custom plugins · Connect' },
});

export const CustomPage = Page.define({
  description:
    'One Custom Plugin on one Computer, drawn in a sandbox. at is the path of the page inside it.',
  path: '/custom/:computer/:plugin',
  params: { computer: Schema.String, plugin: Schema.String },
  query: { at: Schema.optionalKey(Schema.String) },
  metadata: ({ plugin }) => ({
    title: `${plugin.replace(/^custom-/, '')} · Connect`,
  }),
});

export const SETTINGS_SECTIONS = ['account', 'appearance', 'data'] as const;

export const SETTINGS_TITLES = {
  account: 'Account',
  appearance: 'Appearance',
  data: 'Saved data',
} as const;

export const SettingsPage = Page.define({
  path: '/settings/:section',
  params: { section: Schema.Literals(SETTINGS_SECTIONS) },
  metadata: { title: 'Settings · Connect' },
});

export const Place = Schema.TaggedUnion({
  Computers: {},
  Computer: { id: Schema.String },
  Settings: { section: Schema.Literals(SETTINGS_SECTIONS) },
  Plugin: { plugin: Schema.String },
  Customs: {},
});

export type Place = typeof Place.Type;

export const Device = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  pages: {
    Start: StartPage,
    Computers: ComputersPage,
    Computer: ComputerPage,
    Status: StatusPage,
    Settings: SettingsPage,
    Customs: CustomsPage,
    Custom: CustomPage,
    ...pluginPages,
  },
  requires: [Accounts, Cloud, Reach, Network, Store, Saved, Copies, Sandboxes],
  model: {
    who: Schema.NullOr(Who),
    signedIn: Schema.Array(Schema.String),
    heard: Schema.Boolean,
    opened: Schema.Finite,
  },
  data: {
    computers: SavedComputers.result,
    plugins: SavedPlugins.result,
    online: { schema: Schema.Boolean, initial: true },
  },
  state: {
    Opening: {},
    SignedOut: {
      accounts: Schema.Array(Who),
      busy: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Schema.String),
    },
    SignedIn: {
      adding: Schema.NullOr(
        Schema.Struct({ plugin: Schema.String, computer: Schema.String }),
      ),
      addFailed: Schema.NullOr(
        Schema.Struct({ plugin: Schema.String, reason: Schema.String }),
      ),
    },
  },
  message: {
    AccountChanged: {
      who: Schema.NullOr(Who),
      signedIn: Schema.NullOr(Schema.Array(Schema.String)),
      others: Schema.Array(Who),
    },
    Cleared: {},
    Retried: {},
    GoogleChosen: Schema.Struct({}).annotate({
      description:
        "Sign in with Google, leaving for Google's own page and coming back to the same URL",
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make an Account still signed in on this browser the active one, by its id from state.accounts',
    }),
    SignInEnded: { failed: Schema.NullOr(Schema.String) },
    Picked: Schema.Struct({ place: Place }).annotate({
      description:
        'Go to a place picked with the Thumb Picker: a Plugin, Computers, one Computer or a Settings section',
    }),
    Landed: { place: Place },
    AddChosen: Schema.Struct({
      plugin: Schema.String,
      computer: Schema.String,
    }).annotate({
      description:
        'Add a Plugin that runs nowhere yet to a Computer, as its default Instance, from the Plugin’s own page',
    }),
    AddEnded: {
      account: Schema.String,
      plugin: Schema.String,
      failed: Schema.NullOr(Schema.String),
    },
  },
});

export const router = Router.define(Device, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});

export type Route = typeof router.route.Type;
