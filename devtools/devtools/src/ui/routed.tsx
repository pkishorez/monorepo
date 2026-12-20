import { Router } from '@kestack/kabuki/react/routing';
import {
  AppView,
  FakeAppView,
  ProjectView,
  ReviewView,
  TabView,
} from './actor-app/index.js';
import { routes, sourceOf } from './routes.js';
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
    },
    Tab: { view: TabView, props: ({ params }) => ({ name: params.name }) },
    Project: {
      view: ProjectView,
      props: ({ params }) => ({ id: params.id }),
      routes: {
        Review: {
          view: ReviewView,
          props: ({ params, query }) => ({
            project: params.id,
            source: sourceOf(query),
          }),
        },
      },
    },
  },
});
