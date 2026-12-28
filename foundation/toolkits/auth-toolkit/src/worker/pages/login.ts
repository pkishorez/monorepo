import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api, signedOAuthQuery, returnDestination } from './api/index.ts';
import type { LoginData } from './api/index.ts';
import {
  askedOf,
  pageFields,
  pageMessages,
  pageRules,
  pageWorkers,
  readyOf,
  unread,
} from './page.ts';
import { LoginRead } from './reads.ts';
import { LoginQuery } from './routes.ts';
import { Reloads } from './toasts.ts';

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

export const Login = Actor.define('Login', {
  requires: [Api, Reloads, Navigation, ...Replica.requires(LoginRead)],
  props: { query: Schema.Struct(LoginQuery), search: Schema.String },
  data: { page: LoginRead.data },
  model: {
    ...pageFields,
    leaving: Schema.Boolean,
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    ...pageMessages,
    GoogleChosen: {},
    GoogleFailed: { message: Schema.String },
  },
});

const fresh: InstanceOf<typeof Login>['model'] = {
  ...unread,
  leaving: false,
  failure: null,
};

export const LoginLive = Login.build({
  init: () => ({ model: fresh }),
  data: {
    page: LoginRead.read(({ props }) => ({ asked: askedOf(props) })),
  },
  workers: pageWorkers<LoginData>(),
  on: {
    ...pageRules(LoginRead, { fresh: () => fresh }),
    GoogleChosen: (_, { model, props, data }) =>
      model.leaving
        ? {}
        : {
            model: { ...model, leaving: true, failure: null },
            command: google({
              returnTo: returnDestination(
                props.query.return_to,
                readyOf(data.page.value),
              ),
            }),
          },
    GoogleFailed: ({ message }, { model }) => ({
      model: { ...model, leaving: false, failure: message },
    }),
  },
});
