import { Effect, Schema } from 'effect';
import { Actor, Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api } from './api/index.ts';
import type { ConsentData } from './api/index.ts';
import {
  askedOf,
  pageFields,
  pageMessages,
  pageRules,
  pageWorkers,
  readyOf,
  unread,
} from './page.ts';
import { ConsentRead } from './reads.ts';
import { Reloads } from './toasts.ts';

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

export const Consent = Actor.define('Consent', {
  requires: [Api, Reloads, Navigation, ...Replica.requires(ConsentRead)],
  props: { search: Schema.String },
  data: { page: ConsentRead.data },
  state: {
    Asking: { failure: Schema.NullOr(Schema.String) },
    Answering: { accept: Schema.Boolean },
  },
  model: { ...pageFields, chosen: Schema.NullOr(Schema.String) },
  message: {
    ...pageMessages,
    Chosen: { userId: Schema.String },
    Answered: { userId: Schema.String, accept: Schema.Boolean },
    AnswerFailed: { message: Schema.String },
  },
});

const fresh: InstanceOf<typeof Consent>['model'] = {
  ...unread,
  chosen: null,
};
const asking = { _tag: 'Asking', failure: null } as const;

export const ConsentLive = Consent.build({
  init: () => ({ state: asking, model: fresh }),
  data: {
    page: ConsentRead.read(({ props }) => ({ asked: askedOf(props) })),
  },
  workers: pageWorkers<ConsentData>(),
  on: pageRules(ConsentRead, { fresh, freshState: asking }),
  states: {
    Asking: {
      on: {
        Chosen: ({ userId }, { model }) => ({
          model: { ...model, chosen: userId },
        }),
        Answered: ({ userId, accept }, { data }) => {
          const request = readyOf(data.page.value)?.request;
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
