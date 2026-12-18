import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    FakeApps: Route.at('/fake-apps'),
    FakeApp: Route.at('/fake-apps/:id', {
      children: { Tab: Route.at('/tabs/:name') },
    }),
    Tab: Route.at('/tabs/:name'),
  },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
