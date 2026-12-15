import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/routing';

const text = Schema.optionalKey(Schema.String);

export const routes = Router.define({
  Home: Route.at('/'),
  Lotel: Route.at('/lotel'),
  Monoverse: Route.at('/monoverse', {
    query: {
      project: text,
      package: text,
      branch: text,
      base: text,
      view: text,
      file: text,
      shots: text,
    },
  }),
  Kabuki: Route.at('/kabuki', { query: { session: text } }),
});
