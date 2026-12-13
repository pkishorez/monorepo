import { View } from '@kestack/kabuki/react';
import { Start } from '@kestack/kabuki/start';
import { document } from '@kestack/web-platform/app/document';
import { AppLive, router } from '../pages/index.ts';
import { Layout, Theme } from './views/shared/index.ts';
import { HomeView } from './views/home/index.ts';
import { DuneView } from './views/dune/index.ts';
import { KabukiView } from './views/kabuki/index.ts';
import { StdToolkitView } from './views/std-toolkit/index.ts';
import { WebPlatformView } from './views/web-platform/index.ts';
import { NotFound } from './views/not-found/index.ts';
import './styles.css';

const AppView = View.make(AppLive, (self) => {
  const { Home, Kabuki, StdToolkit, WebPlatform, Dune } = self.children;
  const { route } = self.props;
  if (
    WebPlatform &&
    route.page?._tag === 'WebPlatform' &&
    route.page.page?._tag === 'Example'
  )
    return <WebPlatformView instance={WebPlatform} />;
  if (
    Kabuki &&
    route.page?._tag === 'Kabuki' &&
    (route.page.page?._tag === 'Demo' ||
      route.page.page?._tag === 'TodosDemo' ||
      route.page.page?._tag === 'StageDemo' ||
      route.page.page?._tag === 'SnakeRecord')
  )
    return <KabukiView instance={Kabuki} />;
  return (
    <div {...self.root}>
      <Layout>
        {route.notFound !== null ? (
          <NotFound path={route.notFound} />
        ) : (
          ((Home && <HomeView instance={Home} />) ??
          (Kabuki && <KabukiView instance={Kabuki} />) ??
          (StdToolkit && <StdToolkitView instance={StdToolkit} />) ??
          (WebPlatform && <WebPlatformView instance={WebPlatform} />) ??
          (Dune && <DuneView instance={Dune} />))
        )}
      </Layout>
    </div>
  );
});

export default Start.app({
  router,
  view: AppView,
  loading: (
    <main className="flex min-h-dvh items-center justify-center font-mono text-sm text-muted-foreground">
      ke stack
    </main>
  ),
  document: document({
    theme: Theme,
    prompts: { update: 'reload', install: 'off' },
    head: (
      <>
        <link
          rel="icon"
          type="image/svg+xml"
          href="/favicon.svg"
          data-theme-href="/favicon-{theme}.svg"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="96x96"
          href="/favicon-96x96.png"
        />
      </>
    ),
  }),
});
