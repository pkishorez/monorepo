import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { AccountSwitcherView } from '@kestack/web-platform/recipes/account-switcher';
import { Pages, router } from '../../pages/index.ts';
import { Layout, PageIntro } from './shared/index.ts';
import { ApisView } from './apis.tsx';
import { ItemsView } from './items.tsx';
import { QueriesView } from './queries.tsx';
import { ReplicaView } from './replica/index.ts';
import { StaticView } from './rendering.tsx';

export const AppView = View.make(Pages.AppLive, ({ root, props, children }) => (
  <div {...root}>
    <Layout account={<AccountSwitcherView instance={children.account} />}>
      {props.route.notFound !== null ? (
        <PageIntro title="Nothing here">
          No page at{' '}
          <code className="font-mono text-foreground">
            {props.route.notFound}
          </code>
          , so the server answered 404.{' '}
          <Router.Link
            to={router.Static()}
            className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
          >
            Start at Rendering
          </Router.Link>
        </PageIntro>
      ) : (
        ((children.Static && <StaticView instance={children.Static} />) ??
        (children.Items && <ItemsView instance={children.Items} />) ??
        (children.Apis && <ApisView instance={children.Apis} />) ??
        (children.Replica && <ReplicaView instance={children.Replica} />) ??
        (children.Queries && <QueriesView instance={children.Queries} />))
      )}
    </Layout>
  </div>
));
