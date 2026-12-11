import { Layer } from 'effect';
import { Page, Router } from '@kestack/kabuki/routing';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { PocketRpc } from '../apis/index.ts';
import { Apis, ApisLive } from './apis.ts';
import { ItemLive, Items, ItemsLive } from './items.ts';
import { Queries, QueriesLive } from './queries.ts';
import { ClientLive, DynamicLive, Static, StaticLive } from './rendering.ts';
import { Pocket, PocketLive, Replica, ReplicaLive } from './replica/index.ts';
import { Actor } from '@kestack/kabuki';

const AUTH_WORKER_MAX_ACCOUNTS = 5;

const App = Page.define({
  requires: [PocketRpc, Store],
  metadata: { meta: [{ property: 'og:site_name', content: 'Kabuki Start' }] },
  pages: { Static, Items, Apis, Replica, Queries },
});

const AppLive = App.build({
  pages: {
    Static: StaticLive,
    Items: ItemsLive,
    Apis: ApisLive,
    Replica: ReplicaLive,
    Queries: QueriesLive,
  },
  provides: {
    capabilities: [...CurrentAccount.capabilities, Pocket],
    layer: () =>
      Replicas.layer([Pocket]).pipe(Layer.provideMerge(CurrentAccount.layer)),
  },
  children: {
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: AUTH_WORKER_MAX_ACCOUNTS }),
    }),
  },
});

export const router = Router.define(App, {
  notFound: { title: 'Not found · Kabuki Start', robots: 'noindex' },
  scrollRestoration: true,
});

export const Pages = {
  AppLive,
  StaticLive,
  DynamicLive,
  ClientLive,
  ItemsLive,
  ItemLive,
  ApisLive,
  ReplicaLive,
  QueriesLive,
  PocketLive,
};

export type Place = typeof router.place.Type;
