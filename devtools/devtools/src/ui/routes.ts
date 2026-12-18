import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  { Home: Route.at('/'), FakeApps: Route.at('/fake-apps') },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
