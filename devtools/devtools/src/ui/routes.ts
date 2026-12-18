import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define({
  Home: Route.at('/'),
  Worktree: Route.at('/worktree', { query: { path: Schema.String } }),
});
