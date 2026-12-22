import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  {
    Home: Route.at('/'),
    KabukiApp: Route.at('/kabuki-apps/:name'),
    Workbench: Route.at('/workbench/:project', {
      children: {
        Worktree: Route.at('/:worktree', {
          children: { Instance: Route.at('/:instance') },
        }),
      },
    }),
  },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
