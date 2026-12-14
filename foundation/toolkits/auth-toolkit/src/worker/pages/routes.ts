import { Schema } from 'effect';
import { Route, Router } from '@kestack/kabuki/next/routing';

const text = Schema.optionalKey(Schema.String);
const hidden = { robots: 'noindex' };

export const LoginQuery = {
  return_to: text,
  add_account: text,
  client_id: text,
  oauth: text,
  error: text,
  error_description: text,
};

export const DeviceQuery = { code: text, user_code: text, account: text };

export const ConsentQuery = { oauth: text };

export const ErrorQuery = {
  error: text,
  error_description: text,
  return_to: text,
};

export const routes = Router.define(
  {
    Home: Route.at('/', { metadata: hidden }),
    Login: Route.at('/login', { query: LoginQuery, metadata: hidden }),
    Device: Route.at('/device', { query: DeviceQuery, metadata: hidden }),
    Consent: Route.at('/consent', { query: ConsentQuery, metadata: hidden }),
    Error: Route.at('/error', { query: ErrorQuery, metadata: hidden }),
  },
  { metadata: hidden, notFound: hidden },
);

export type Routes = typeof routes;
