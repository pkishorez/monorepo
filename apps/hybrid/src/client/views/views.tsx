import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { AccountSwitcherRail } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Pages, routes } from '../../pages/index.ts';
import { Screen, Shell } from './shared/index.ts';
import { AuthView } from './auth.tsx';
import { DeskIslandView } from './desk-island.tsx';
import { DownloadsView } from './downloads.tsx';
import { LiveActivityView } from './live-activity.tsx';
import { LiveStatusView } from './live-status.tsx';
import { LiveUpdateView } from './live-update.tsx';
import { HapticsView } from './haptics.tsx';
import { LocationView } from './location.tsx';
import { NotificationsView } from './notifications.tsx';
import { OverviewView } from './overview.tsx';
import { SelfTestView } from './self-test.tsx';
import { ShareView } from './share.tsx';
import { SyncView } from './sync.tsx';
import { UpdatesView } from './updates.tsx';

const AppView = View.make(Pages.AppLive, ({ root, children }) => (
  <div {...root} className="contents">
    <Shell account={<AccountSwitcherRail instance={children.account} />}>
      <Router.Outlet />
    </Shell>
  </div>
));

function NotFound({ path }: { readonly path: string }) {
  return (
    <Screen title="Nothing here">
      <p className="text-body text-muted-foreground">
        No page at <code className="font-mono text-foreground">{path}</code>.{' '}
        <Router.Link
          to={routes.Overview()}
          className="text-foreground underline underline-offset-4"
        >
          Go to the Overview
        </Router.Link>
      </p>
    </Screen>
  );
}

export const App = Router.mount(routes, {
  view: AppView,
  notFound: NotFound,
  routes: {
    Overview: { view: OverviewView },
    SelfTest: {
      view: SelfTestView,
      props: ({ query }) => ({
        auto: query.auto ?? null,
        run: query.run ?? null,
      }),
    },
    Downloads: { view: DownloadsView },
    LiveStatus: { view: LiveStatusView },
    Sync: { view: SyncView },
    Haptics: { view: HapticsView },
    Location: { view: LocationView },
    Notifications: { view: NotificationsView },
    Share: { view: ShareView },
    DeskIsland: { view: DeskIslandView },
    LiveActivity: { view: LiveActivityView },
    LiveUpdate: { view: LiveUpdateView },
    Updates: { view: UpdatesView },
    Auth: { view: AuthView },
  },
});
