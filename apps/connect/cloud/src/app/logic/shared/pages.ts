import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { Page, Router } from '@kestack/kabuki/routing';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Reach } from '../../../services/reach/contract/index.ts';
import { AccountData, Computer, InstanceChange, Offered } from './account.ts';

export const PluginsPage = Page.define({
  path: '/',
  metadata: { title: 'Plugins · Connect' },
});

export const PluginPage = Page.define({
  path: '/plugins/:name',
  params: { name: Schema.String },
  metadata: ({ name }) => ({ title: `${name} · Connect` }),
});

export const ComputerPage = Page.define({
  path: '/:id',
  params: { id: Schema.String },
  metadata: { title: 'Computer · Connect' },
});

export const StatusPage = Page.define({
  path: '/:id/plugins/:name/:instance',
  params: { id: Schema.String, name: Schema.String, instance: Schema.String },
  metadata: ({ name, instance }) => ({
    title: `${name}/${instance} status · Connect`,
  }),
});

export const ComputersPage = Page.define({
  path: '/computers',
  metadata: { title: 'Computers · Connect' },
  pages: { Computer: ComputerPage, Status: StatusPage },
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const Device = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  pages: {
    Plugins: PluginsPage,
    Plugin: PluginPage,
    Computers: ComputersPage,
  },
  requires: [Accounts, Cloud, Reach],
  model: { account: Schema.NullOr(AccountData) },
  message: {
    AccountChanged: { id: Schema.NullOr(Schema.String) },
    Listed: {
      computers: Schema.Array(Computer),
      catalog: Schema.Array(Offered),
      at: Schema.Finite,
    },
    ListFailed: { reason: Schema.String },
    InstanceChanged: asked(
      { computer: Schema.String, change: InstanceChange },
      'Add, stop, start or delete one Instance on one Computer. Deleting stops it and keeps its data on the Computer, so adding one of the same name finds it again',
    ),
    ChangeSettled: { computer: Schema.String, key: Schema.String },
    ChangeFailed: {
      computer: Schema.String,
      key: Schema.String,
      reason: Schema.String,
    },
  },
});

export const router = Router.define(Device, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});
