import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  Api,
  LoginData,
  returnDestination,
  signedOAuthQuery,
} from './api/index.ts';
import { titled } from './metadata.ts';
import { followPageAccounts, readyData } from './shown.ts';

const query = {
  search: Page.wholeQuery,
  return_to: Schema.optionalKey(Schema.String),
  add_account: Schema.optionalKey(Schema.String),
  client_id: Schema.optionalKey(Schema.String),
  error: Schema.optionalKey(Schema.String),
  error_description: Schema.optionalKey(Schema.String),
};

const google = Command.make('google', {
  args: Schema.Struct({ returnTo: Schema.String }),
  run: ({ returnTo }) =>
    Effect.gen(function* () {
      const api = yield* Api;
      const here = yield* api.location;
      const oauthQuery = signedOAuthQuery(here.search);
      const errorTo = new URL(here.pathname + here.search, here.origin);
      errorTo.searchParams.delete('error');
      errorTo.searchParams.delete('error_description');
      const url = yield* api.google({
        errorTo: errorTo.href,
        oauthQuery,
        returnTo: oauthQuery ? undefined : new URL(returnTo, here.origin).href,
      });
      yield* api.leave(url);
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'GoogleFailed' as const,
          message: error.message,
        }),
      ),
    ),
});

export const Login = Page.define({
  path: '/login',
  query,
  render: 'dynamic',
  staleTime: 0,
  loader: LoginData,
  metadata: (_, data) => titled('Sign in')(data),
  requires: [Api],
  model: Schema.Struct({
    leaving: Schema.Boolean,
    failure: Schema.NullOr(Schema.String),
  }),
  message: Schema.TaggedUnion({
    GoogleChosen: {},
    GoogleFailed: { message: Schema.String },
  }),
});

export const LoginLive = Login.build({
  init: () => ({
    model: { leaving: false, failure: null },
  }),
  workers: {
    accounts: {
      run: (self) => followPageAccounts(self),
    },
  },
  on: {
    GoogleChosen: (_, { model, props, data }) =>
      model.leaving
        ? {}
        : {
            model: { ...model, leaving: true, failure: null },
            command: google({
              returnTo: returnDestination(
                props.query.return_to,
                readyData(data.loader),
              ),
            }),
          },
    GoogleFailed: ({ message }, { model }) => ({
      model: { ...model, leaving: false, failure: message },
    }),
  },
});
