import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  { Home: Route.at('/') },
  {
    metadata: { title: 'Connect' },
    notFound: { title: 'Not found · Connect', robots: 'noindex' },
  },
);
