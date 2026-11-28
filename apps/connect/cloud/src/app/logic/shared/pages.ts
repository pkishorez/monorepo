import { Schema } from 'effect';
import { Page, Router } from '@kestack/kabuki/routing';

export const HomePage = Page.define({
  path: '/',
  metadata: { title: 'Plugins · Connect' },
});

export const StatusPage = Page.define({
  path: '/:id/plugins/:name',
  params: { id: Schema.String, name: Schema.String },
  metadata: ({ name }) => ({ title: `${name} · Connect` }),
});

export const ComputersPage = Page.define({
  path: '/computers',
  metadata: { title: 'Computers · Connect' },
  pages: { Status: StatusPage },
});

export const PluginPage = Page.define({
  path: '/plugins/:name',
  params: { name: Schema.String },
  metadata: ({ name }) => ({ title: `${name} · Connect` }),
});

export const Connect = Page.define({
  render: 'client',
  metadata: { title: 'Connect' },
  pages: { Home: HomePage, Computers: ComputersPage, Plugin: PluginPage },
});

export const router = Router.define(Connect, {
  notFound: { title: 'Not found · Connect', robots: 'noindex' },
});
