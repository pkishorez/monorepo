import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/next/routing';
import { Start } from '@kestack/kabuki/next/start';
import { document } from '@kestack/web-platform/app/document/next';
import { routes } from './routes.ts';
import type { SiteRoute } from './routes.ts';
import { Layout, Theme } from './client/views/shared/index.ts';
import { HomeView } from './client/views/home/index.ts';
import { DuneDocView, DuneView } from './client/views/dune/index.ts';
import {
  DemoView,
  KabukiDocView,
  KabukiView,
  SnakeRecordView,
  StageDemoView,
  TodosDemoView,
} from './client/views/kabuki/index.ts';
import {
  StdToolkitDocView,
  StdToolkitView,
} from './client/views/std-toolkit/index.ts';
import {
  ExampleView,
  WebPlatformDocView,
  WebPlatformView,
} from './client/views/web-platform/index.ts';
import { NotFound } from './client/views/not-found/index.ts';
import './client/styles.css';

const fillsTheScreen = (route: SiteRoute | null) =>
  (route?._tag === 'WebPlatform' && route.child?._tag === 'Example') ||
  (route?._tag === 'Kabuki' &&
    route.child !== null &&
    route.child._tag !== 'Doc');

const Docs = Actor.define('Docs', {}).build({});

const DocsView = View.make(Docs, () => {
  const { route } = Router.useRouter<typeof routes>();
  return fillsTheScreen(route) ? (
    <Router.Outlet />
  ) : (
    <Layout>
      <Router.Outlet />
    </Layout>
  );
});

export const App = Router.mount(routes, {
  view: DocsView,
  notFound: NotFound,
  routes: {
    Home: { view: HomeView },
    Kabuki: {
      view: KabukiView,
      routes: {
        Doc: { view: KabukiDocView, props: ({ params }) => params },
        Demo: { view: DemoView },
        TodosDemo: { view: TodosDemoView },
        StageDemo: { view: StageDemoView },
        SnakeRecord: { view: SnakeRecordView },
      },
    },
    StdToolkit: {
      view: StdToolkitView,
      routes: {
        Doc: { view: StdToolkitDocView, props: ({ params }) => params },
      },
    },
    WebPlatform: {
      view: WebPlatformView,
      routes: {
        Doc: { view: WebPlatformDocView, props: ({ params }) => params },
        Example: { view: ExampleView, props: ({ params }) => params },
      },
    },
    Dune: {
      view: DuneView,
      routes: { Doc: { view: DuneDocView, props: ({ params }) => params } },
    },
  },
});

export default Start.app({
  routed: App,
  name: 'docs',
  loading: (
    <main className="flex min-h-dvh items-center justify-center font-mono text-sm text-muted-foreground">
      ke stack
    </main>
  ),
  ...document({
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
