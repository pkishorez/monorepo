import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { Api, ConsentData } from './api/index.ts';
import { titled } from './metadata.ts';
import { followPageAccounts, readyData } from './shown.ts';

export const signInToContinue = (query: string) => `/login?${query}`;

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

export const Consent = Page.define({
  path: '/consent',
  query: { search: Page.wholeQuery },
  render: 'dynamic',
  staleTime: 0,
  loader: ConsentData,
  metadata: (_, data) => titled('Allow access')(data),
  requires: [Api],
  state: Schema.TaggedUnion({
    Asking: { failure: Schema.NullOr(Schema.String) },
    Answering: { accept: Schema.Boolean },
  }),
  model: Schema.Struct({ chosen: Schema.NullOr(Schema.String) }),
  message: Schema.TaggedUnion({
    Chosen: { userId: Schema.String },
    Answered: { userId: Schema.String, accept: Schema.Boolean },
    AnswerFailed: { message: Schema.String },
  }),
});

export const ConsentLive = Consent.build({
  init: () => ({
    state: { _tag: 'Asking', failure: null },
    model: { chosen: null },
  }),
  workers: {
    accounts: {
      run: (self) => followPageAccounts(self),
    },
  },
  states: {
    Asking: {
      on: {
        Chosen: ({ userId }) => ({ model: { chosen: userId } }),
        Answered: ({ userId, accept }, { data }) => {
          const request = readyData(data.loader)?.request;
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
