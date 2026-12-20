import { Effect, Schema, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { LiveStatus } from '@kestack/plugin-live-status';
import { Notifications } from '@kestack/plugin-notifications';
import { parseShellPath, shellOpens } from '@kestack/web-platform/shell';
import {
  AccountSwitcherLive,
  CurrentAccount,
} from '@kestack/web-platform/ui/blocks/account-switcher';
import { routes } from './routes.ts';
import { AuthLive } from './auth.ts';
import { DeskIslandLive } from './desk-island.ts';
import { LiveActivityLive } from './live-activity.ts';
import { LiveStatusLive } from './live-status.ts';
import { LiveUpdateLive } from './live-update.ts';
import { DownloadsLive } from './downloads.ts';
import { HapticsLive } from './haptics.ts';
import { LocationLive } from './location.ts';
import { NotificationsLive } from './notifications.ts';
import { OverviewLive } from './overview.ts';
import { SelfTestLive } from './self-test/index.ts';
import { ShareLive } from './share.ts';
import { SyncLive } from './sync.ts';
import { UpdatesLive } from './updates.ts';

const AUTH_WORKER_MAX_ACCOUNTS = 5;

const placeFor = (path: string) => {
  const read = routes.read(path);
  return read._tag === 'Found'
    ? read.route
    : read._tag === 'Redirect'
      ? read.to
      : null;
};

const AppLive = Actor.define('App', {
  requires: [LiveStatus, Notifications, Navigation],
  message: {
    DeepLinked: { path: Schema.String },
  },
}).build({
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
  UpdatesLive,
};
