import { Schema } from 'effect';
import { InspectorTab } from '@kestack/devtools-kabuki/devtools';
import { Route, Router } from '@kestack/kabuki/routing';

const query = { tab: Schema.optionalKey(InspectorTab) };

export const routes = Router.define(
  {
    Home: Route.at('/'),
    KabukiApp: Route.at('/kabuki-apps/:name'),
    Workbench: Route.at('/workbench/:project', {
      children: {
        Worktree: Route.at('/:worktree', {
          children: {
            Tests: Route.at('/tests/:group', {
              children: { Scenario: Route.at('/:scenario') },
            }),
            Instance: Route.at('/:instance', {
              children: { Kabuki: Route.at('/kabuki/:session', { query }) },
            }),
            Browser: Route.at('/:instance/browsers/:browser', {
              children: { Kabuki: Route.at('/kabuki', { query }) },
            }),
          },
        }),
      },
    }),
  },
  { base: import.meta.env.BASE_URL.replace(/\/$/, '') },
);
