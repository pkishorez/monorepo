import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/next/routing';

const deck = { deck: Schema.optionalKey(Schema.String) };

export const routes = Router.define({
  Library: Route.at('/'),
  Control: Route.at('/control', { query: deck }),
  Stage: Route.at('/stage', { query: deck }),
});
