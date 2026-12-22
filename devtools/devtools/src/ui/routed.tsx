import { Router } from '@kestack/kabuki/react/routing';
import { AppView } from './actor-app/index.js';
import { kabukiAppPage } from './kabuki-apps/page.js';
import { routes } from './routes.js';
import { NotFound } from './view.js';

export const Routed = Router.mount(routes, {
  view: AppView,
  notFound: NotFound,
  routes: {
    Home: {},
    KabukiApp: kabukiAppPage,
  },
});
