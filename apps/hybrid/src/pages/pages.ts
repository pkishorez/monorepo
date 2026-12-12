import { Actor } from '@kestack/kabuki';
import { Page, Router } from '@kestack/kabuki/routing';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/ui/blocks/account-switcher';
import { Auth, AuthLive } from './auth.ts';
import { DeskIslandLive, DeskIslandPage } from './desk-island.ts';
import { LiveActivityLive, LiveActivityPage } from './live-activity.ts';
import { LiveStatusLive, LiveStatusPage } from './live-status.ts';
import { LiveUpdateLive, LiveUpdatePage } from './live-update.ts';
import { Downloads, DownloadsLive } from './downloads.ts';
import { HapticsLive, HapticsPage } from './haptics.ts';
import { LocationLive, LocationPage } from './location.ts';
import { NotificationsLive, NotificationsPage } from './notifications.ts';
import { Overview, OverviewLive } from './overview.ts';
import { SelfTest, SelfTestLive } from './self-test/index.ts';
import { ShareLive, SharePage } from './share.ts';
import { Sync, SyncLive } from './sync.ts';

const AUTH_WORKER_MAX_ACCOUNTS = 5;

const App = Page.define({
  metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
  pages: {
    Overview,
    SelfTest,
    Downloads,
    LiveStatus: LiveStatusPage,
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
    LiveStatus: LiveStatusLive,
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
    account: Actor.child(AccountSwitcherLive, {
      input: () => ({ maxAccounts: AUTH_WORKER_MAX_ACCOUNTS }),
    }),
  },
});

export const router = Router.define(App, {
  notFound: { title: 'Not found · Hybrid', robots: 'noindex' },
  scrollRestoration: true,
});

export const Pages = {
  AppLive,
  OverviewLive,
  DownloadsLive,
  LiveStatusLive,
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

export type Place = typeof router.place.Type;
