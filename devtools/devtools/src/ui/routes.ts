import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    KabukiApp: Route.at('/kabuki-apps/:name'),
  },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
