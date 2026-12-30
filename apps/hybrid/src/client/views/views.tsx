import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { AccountSwitcherRail } from '@kestack/web-platform/ui/blocks/account-switcher';
import { Toaster, toast } from '@kestack/web-platform/ui/components/toast';
import { Pages, routes } from '../../pages/index.ts';
import { Screen, Shell } from './shared/index.ts';
import { RecorderView, RecordingLink } from './recorder.tsx';
import { AuthView } from './auth.tsx';
import { ColorView } from './color.tsx';
import { FeedbackView } from './feedback.tsx';
import { GesturesView } from './gestures.tsx';
import { HapticsView } from './haptics.tsx';
import { OverviewView } from './overview.tsx';
import { UpdatesView } from './updates.tsx';

const AppView = View.make(Pages.AppLive, ({ root, children, model }) => (
  <div {...root} className="contents">
    <Toaster toaster={toast} />
    <Shell account={<AccountSwitcherRail instance={children.account} />}>
      <Router.Outlet />
      {model.recording && <RecordingLink />}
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
    Recorder: { view: RecorderView },
    Overview: { view: OverviewView },
    Color: { view: ColorView },
    Feedback: { view: FeedbackView },
    Gestures: { view: GesturesView },
    Haptics: { view: HapticsView },
    Updates: { view: UpdatesView },
    Auth: { view: AuthView },
  },
});
