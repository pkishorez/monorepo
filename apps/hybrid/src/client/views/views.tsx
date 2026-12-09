import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { AccountSwitcherView } from '@kestack/web-platform/recipes/account-switcher';
import { Pages, router } from '../../shared/pages/index.ts';
import { Layout, PageIntro } from '../components/index.ts';
import { AuthView } from './auth.tsx';
import { DownloadsView } from './downloads.tsx';
import { OverviewView } from './overview.tsx';
import { SelfTestView } from './self-test.tsx';
import { SyncView } from './sync.tsx';

/*
 * The root page's View: the layout with the Account Switcher in its
 * header, and the one page the URL names. A URL
 * that names no page draws not found, and the server answers 404.
 */

export const AppView = View.make(Pages.AppLive, ({ root, props, children }) => (
  <div {...root}>
    <Layout account={<AccountSwitcherView instance={children.account} />}>
      {props.route.notFound !== null ? (
        <PageIntro title="Nothing here">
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
        </PageIntro>
      ) : (
        ((children.Overview && <OverviewView instance={children.Overview} />) ??
        (children.Downloads && (
          <DownloadsView instance={children.Downloads} />
        )) ??
        (children.Sync && <SyncView instance={children.Sync} />) ??
        (children.Auth && <AuthView instance={children.Auth} />) ??
        (children.SelfTest && <SelfTestView instance={children.SelfTest} />))
      )}
    </Layout>
  </div>
));
