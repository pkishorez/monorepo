import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/routing';

export const routes = Router.define(
  {
    Kabuki: Route.at('/kabuki', {
      query: { session: Schema.optionalKey(Schema.String) },
    }),
  },
  { redirect: { '/': (r) => r.Kabuki() } },
);
