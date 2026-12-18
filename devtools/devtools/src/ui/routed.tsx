import { Router } from '@kestack/kabuki/react/routing';
import { AppView, FakeAppView, TabView } from './actor-app/index.js';
import { routes } from './routes.js';
import { NotFound } from './view.js';

export const Routed = Router.mount(routes, {
  view: AppView,
  notFound: NotFound,
  routes: {
    Home: {},
    FakeApps: {},
    FakeApp: {
      view: FakeAppView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Tab: { view: TabView, props: ({ params }) => ({ name: params.name }) },
      },
    },
    Tab: { view: TabView, props: ({ params }) => ({ name: params.name }) },
  },
});
