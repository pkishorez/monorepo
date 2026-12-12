import { Effect, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Page, Router } from '@kestack/kabuki/routing';
import { LiveStatus } from '@kestack/plugin-live-status';
import { Notifications } from '@kestack/plugin-notifications';
import { parseShellPath, shellOpens } from '@kestack/web-platform/shell';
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
  requires: [LiveStatus, Notifications],
  metadata: { meta: [{ property: 'og:site_name', content: 'Hybrid' }] },
  message: {
    DeepLinked: { path: Schema.String },
  },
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

export const router = Router.define(App, {
  notFound: { title: 'Not found · Hybrid', robots: 'noindex' },
  scrollRestoration: true,
});

const placeFor = (path: string) => {
  const pathname = path.split(/[?#]/)[0] ?? '/';
  switch (pathname) {
    case '/':
      return router.Overview();
    case '/downloads':
      return router.Downloads();
    case '/live-status':
      return router.LiveStatus();
    case '/sync':
      return router.Sync();
    case '/haptics':
      return router.Haptics();
    case '/location':
      return router.Location();
    case '/notifications':
      return router.Notifications();
    case '/share':
      return router.Share();
    case '/desk-island':
      return router.DeskIsland();
    case '/live-activity':
      return router.LiveActivity();
    case '/live-update':
      return router.LiveUpdate();
    case '/self-test':
      return router.SelfTest();
    case '/auth':
      return router.Auth();
    default:
      return null;
  }
};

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
  workers: {
    deepLinks: {
      run: (self) =>
        Effect.gen(function* () {
          const liveStatus = yield* LiveStatus;
          const notifications = yield* Notifications;
          const incoming = Stream.mergeAll(
            [shellOpens, liveStatus.opened, notifications.tapped],
            { concurrency: 'unbounded' },
          );
          yield* Stream.runForEach(incoming, (raw) => {
            const path = parseShellPath(raw);
            return path === null
              ? Effect.void
              : self.send({ _tag: 'DeepLinked', path });
          });
        }),
    },
  },
  on: {
    DeepLinked: ({ path }) => {
      const place = placeFor(path);
      return place === null ? {} : { command: Router.push(place) };
    },
  },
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
