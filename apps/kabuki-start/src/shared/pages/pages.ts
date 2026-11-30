import { Layer } from 'effect';
import { Page, Router } from '@kestack/kabuki/routing';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { PocketRpc } from '../../apis/pocket/index.ts';
import { Pocket } from '../../replicas/pocket/index.ts';
import { Apis, ApisLive } from './apis.ts';
import { ItemLive, Items, ItemsLive } from './items.ts';
import { Queries, QueriesLive } from './queries.ts';
import { ClientLive, DynamicLive, Static, StaticLive } from './rendering.ts';
import { PocketLive, Replica, ReplicaLive } from './replica/index.ts';
import { Actor } from '@kestack/kabuki';

/*
 * The root page, with the five pages under it, and the router read down
 * from it. Both sides import this: the server for the router its Loaders
 * are checked against, the browser for every page's build its Views draw.
 * The root page also holds the Account Switcher, which its View draws in
 * the header, and Provides every page `CurrentAccount`. It binds the
 * Pocket Replica too, once for the whole app, its Gate reading that same
 * `CurrentAccount`, so an Instance a page leaves runs on for its GC Time,
 * and another page reading it meanwhile finds it running.
 */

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
    // The Auth Worker's `maxAccounts`: its default, 5.
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
});

export const router = Router.define(App, {
  notFound: { title: 'Not found · Kabuki Start', robots: 'noindex' },
  scrollRestoration: true,
});

/** Every page's build, and the Pocket the Replica page places, for their Views. */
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

/** A place's dotted name, as the router writes it: `Static.Dynamic`. */
export type Place = typeof router.place.Type;
