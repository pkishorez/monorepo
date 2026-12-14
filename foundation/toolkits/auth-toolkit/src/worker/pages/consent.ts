import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/next/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api, ConsentData, OAUTH_QUERY } from './api/index.ts';
import {
  loadFields,
  loadMessages,
  loadRules,
  pageWorkers,
  readyOf,
  unloaded,
} from './load.ts';
import { ConsentQuery } from './routes.ts';
import { Reloads } from './toasts.ts';

export const signInToContinue = (query: string) =>
  `/login?${new URLSearchParams({ [OAUTH_QUERY]: query })}`;

const answer = Command.make('answer', {
  args: Schema.Struct({
    query: Schema.String,
    userId: Schema.String,
    accept: Schema.Boolean,
  }),
  run: (args) =>
    Effect.gen(function* () {
      const api = yield* Api;
      yield* api.leave(yield* api.consentAnswer(args));
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'AnswerFailed' as const,
          message: error.message,
        }),
      ),
    ),
});

export const Consent = Actor.define('Consent', {
  requires: [Api, Reloads, Navigation],
  props: { query: Schema.Struct(ConsentQuery) },
  state: {
    Asking: { failure: Schema.NullOr(Schema.String) },
    Answering: { accept: Schema.Boolean },
  },
  model: { ...loadFields(ConsentData), chosen: Schema.NullOr(Schema.String) },
  message: {
    ...loadMessages(ConsentData),
    Chosen: { userId: Schema.String },
    Answered: { userId: Schema.String, accept: Schema.Boolean },
    AnswerFailed: { message: Schema.String },
  },
});

const fresh: InstanceOf<typeof Consent>['model'] = {
  ...unloaded,
  chosen: null,
};
const asking = { _tag: 'Asking', failure: null } as const;

export const ConsentLive = Consent.build({
  init: () => ({ state: asking, model: fresh }),
  workers: pageWorkers('consent', ConsentData),
  on: loadRules(fresh, asking),
  states: {
    Asking: {
      on: {
        Chosen: ({ userId }, { model }) => ({
          model: { ...model, chosen: userId },
        }),
        Answered: ({ userId, accept }, { model }) => {
          const request = readyOf(model)?.request;
          return request?._tag === 'Found'
            ? {
                state: { _tag: 'Answering', accept },
                command: answer({ query: request.query, userId, accept }),
              }
            : {};
        },
      },
    },
    Answering: {
      on: {
        AnswerFailed: ({ message }) => ({
          state: { _tag: 'Asking', failure: message },
        }),
      },
    },
  },
});
