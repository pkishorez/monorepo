import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Page, Router } from '@kestack/kabuki/routing';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Copies } from '../../../services/copies/contract/index.ts';
import { Network } from '../../../services/network/contract/index.ts';
import { Reach } from '../../../services/reach/contract/index.ts';
import { Store } from '@kestack/std-toolkit/replica';
import { Saved, SavedComputers, SavedPlugins } from './replica.ts';
import { Who } from './saved.ts';

export const HomePage = Page.define({
  path: '/',
  metadata: { title: 'Connect' },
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

export const PluginPage = Page.define({
  path: '/plugins/:plugin',
  params: { plugin: Schema.String },
  query: { i: Schema.optionalKey(Schema.String) },
  metadata: ({ plugin }) => ({ title: `${plugin} · Connect` }),
});

export const SettingsPage = Page.define({
  path: '/settings',
  metadata: { title: 'Settings · Connect' },
});

export const Device = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  below: true,
  pages: {
    Home: HomePage,
    Computer: ComputerPage,
    Status: StatusPage,
    Plugin: PluginPage,
    Settings: SettingsPage,
  },
  requires: [Accounts, Cloud, Reach, Network, Store, Saved, Copies],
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
  message: {
    AccountChanged: {
      who: Schema.NullOr(Who),
      signedIn: Schema.NullOr(Schema.Array(Schema.String)),
    },
    Cleared: {},
    Retried: {},
  },
});

export const router = Router.define(Device, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});

export type Route = typeof router.route.Type;
