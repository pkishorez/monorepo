import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { AccountSwitcherRail } from '@kestack/web-platform/recipes/account-switcher';
import { Pages, router } from '../../shared/pages/index.ts';
import { Screen, Shell } from '../components/index.ts';
import { AuthView } from './auth.tsx';
import { DeskIslandView } from './desk-island.tsx';
import { DownloadsView } from './downloads.tsx';
import { LiveActivityView } from './live-activity.tsx';
import { LiveUpdateView } from './live-update.tsx';
import { HapticsView } from './haptics.tsx';
import { LocationView } from './location.tsx';
import { NotificationsView } from './notifications.tsx';
import { OverviewView } from './overview.tsx';
import { SelfTestView } from './self-test.tsx';
import { ShareView } from './share.tsx';
import { SyncView } from './sync.tsx';

/*
 * The root page's View: the shell, with the Account Switcher at the
 * sidebar's foot, and the one page the URL names. A URL that names no page
 * draws not found, and the server answers 404.
 */

export const AppView = View.make(Pages.AppLive, ({ root, props, children }) => (
  <div {...root} className="contents">
    <Shell account={<AccountSwitcherRail instance={children.account} />}>
      {props.route.notFound !== null ? (
        <Screen title="Nothing here">
          <p className="text-body text-muted-foreground">
            No page at{' '}
            <code className="font-mono text-foreground">
              {props.route.notFound}
            </code>
            .{' '}
            <Router.Link
              to={router.Overview()}
              className="text-foreground underline underline-offset-4"
            >
              Go to the Overview
            </Router.Link>
          </p>
        </Screen>
      ) : (
        ((children.Overview && <OverviewView instance={children.Overview} />) ??
        (children.SelfTest && <SelfTestView instance={children.SelfTest} />) ??
        (children.Downloads && (
          <DownloadsView instance={children.Downloads} />
        )) ??
        (children.Sync && <SyncView instance={children.Sync} />) ??
        (children.Haptics && <HapticsView instance={children.Haptics} />) ??
        (children.Location && <LocationView instance={children.Location} />) ??
        (children.Notifications && (
          <NotificationsView instance={children.Notifications} />
        )) ??
        (children.Share && <ShareView instance={children.Share} />) ??
        (children.DeskIsland && (
          <DeskIslandView instance={children.DeskIsland} />
        )) ??
        (children.LiveActivity && (
          <LiveActivityView instance={children.LiveActivity} />
        )) ??
        (children.LiveUpdate && (
          <LiveUpdateView instance={children.LiveUpdate} />
        )) ??
        (children.Auth && <AuthView instance={children.Auth} />))
      )}
    </Shell>
  </div>
));
