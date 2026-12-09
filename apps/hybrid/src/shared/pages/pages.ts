import { Actor } from '@kestack/kabuki';
import { Page, Router } from '@kestack/kabuki/routing';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { Auth, AuthLive } from './auth.ts';
import { Downloads, DownloadsLive } from './downloads.ts';
import { Overview, OverviewLive } from './overview.ts';
import { SelfTest, SelfTestLive } from './self-test/index.ts';
import { Sync, SyncLive } from './sync.ts';

/*
 * The root page, with the five pages under it, and the router read down
 * from it. Both sides import this: the server for the router, the browser
 * for every page's build its Views draw. The root page holds the Account
 * Switcher, which its View draws in the header, and Provides every page
 * `CurrentAccount`.
 */

const App = Page.define({
  metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
  pages: { Overview, Downloads, Sync, Auth, SelfTest },
});

const AppLive = App.build({
  pages: {
    Overview: OverviewLive,
    Downloads: DownloadsLive,
    Sync: SyncLive,
    Auth: AuthLive,
    SelfTest: SelfTestLive,
  },
  provides: {
    capabilities: CurrentAccount.capabilities,
    layer: () => CurrentAccount.layer,
  },
  children: {
    // The Auth Worker's `maxAccounts`: its default, 5.
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: 5 }),
    }),
  },
});

export const router = Router.define(App, {
  notFound: { title: 'Not found · Hybrid', robots: 'noindex' },
  scrollRestoration: true,
});

/** Every page's build, for their Views. */
export const Pages = {
  AppLive,
  OverviewLive,
  DownloadsLive,
  SyncLive,
  AuthLive,
  SelfTestLive,
};

/** A place's dotted name, as the router writes it: `Downloads`. */
export type Place = typeof router.place.Type;
