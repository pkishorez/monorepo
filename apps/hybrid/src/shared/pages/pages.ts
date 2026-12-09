import { Actor } from '@kestack/kabuki';
import { Page, Router } from '@kestack/kabuki/routing';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/recipes/account-switcher';
import { Auth, AuthLive } from './auth.ts';
import { DeskIslandLive, DeskIslandPage } from './desk-island.ts';
import { LiveActivityLive, LiveActivityPage } from './live-activity.ts';
import { LiveUpdateLive, LiveUpdatePage } from './live-update.ts';
import { Downloads, DownloadsLive } from './downloads.ts';
import { HapticsLive, HapticsPage } from './haptics.ts';
import { LocationLive, LocationPage } from './location.ts';
import { NotificationsLive, NotificationsPage } from './notifications.ts';
import { Overview, OverviewLive } from './overview.ts';
import { SelfTest, SelfTestLive } from './self-test/index.ts';
import { ShareLive, SharePage } from './share.ts';
import { Sync, SyncLive } from './sync.ts';

/*
 * The root page, with every page under it, and the router read down
 * from it. Both sides import this: the server for the router, the browser
 * for every page's build its Views draw. The root page holds the Account
 * Switcher, which its View draws in the header, and Provides every page
 * `CurrentAccount`.
 */

const App = Page.define({
  metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
  pages: {
    Overview,
    SelfTest,
    Downloads,
    Sync,
    Haptics: HapticsPage,
    Location: LocationPage,
    Notifications: NotificationsPage,
    Share: SharePage,
    DeskIsland: DeskIslandPage,
    LiveActivity: LiveActivityPage,
    LiveUpdate: LiveUpdatePage,
    Auth,
  },
});

const AppLive = App.build({
  pages: {
    Overview: OverviewLive,
    SelfTest: SelfTestLive,
    Downloads: DownloadsLive,
    Sync: SyncLive,
    Haptics: HapticsLive,
    Location: LocationLive,
    Notifications: NotificationsLive,
    Share: ShareLive,
    DeskIsland: DeskIslandLive,
    LiveActivity: LiveActivityLive,
    LiveUpdate: LiveUpdateLive,
    Auth: AuthLive,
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
  HapticsLive,
  LocationLive,
  NotificationsLive,
  ShareLive,
  DeskIslandLive,
  LiveActivityLive,
  LiveUpdateLive,
};

/** A place's dotted name, as the router writes it: `Downloads`. */
export type Place = typeof router.place.Type;
