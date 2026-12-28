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
    scopes: Schema.Array(Schema.String),
    note: Schema.String,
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
  model: {
    ...pageFields,
    chosen: Schema.NullOr(Schema.String),
    refused: Schema.Array(Schema.String),
  },
  message: {
    ...pageMessages,
    RequestShown: {},
    Chosen: { userId: Schema.String },
    ScopeTicked: { name: Schema.String, allowed: Schema.Boolean },
    Allowed: { userId: Schema.String, note: Schema.String },
    Refused: { userId: Schema.String },
    AnswerFailed: { message: Schema.String },
  },
});

const fresh: InstanceOf<typeof Consent>['model'] = {
  ...unread,
  chosen: null,
  refused: [],
};
const asking = { _tag: 'Asking', failure: null } as const;

type Request = ConsentData['request'];

export const allowedOf = (request: Request, refused: ReadonlyArray<string>) =>
  request._tag === 'Found'
    ? request.scopes.filter(
        ({ name, optional }) => !optional || !refused.includes(name),
      )
    : [];

export const allowsNothing = (
  request: Request,
  refused: ReadonlyArray<string>,
) =>
  request._tag === 'Found' &&
  request.scopes.some(({ optional }) => optional) &&
  !allowedOf(request, refused).some(({ optional }) => optional);

export const ConsentLive = Consent.build({
  init: () => ({ state: asking, model: fresh }),
  data: {
    page: ConsentRead.read(({ props }) => ({ asked: askedOf(props) })),
  },
  workers: {
    ...pageWorkers<ConsentData>(),
    request: {
      each: ({ props }) => [props.search],
      run: (self) => self.send({ _tag: 'RequestShown' }),
    },
  },
  on: {
    ...pageRules(ConsentRead, {
      fresh: ({ refused }) => ({ ...fresh, refused }),
      freshState: asking,
    }),
    RequestShown: (_, { model }) => ({
      state: asking,
      model: { ...model, chosen: null, refused: [] },
    }),
  },
  states: {
    Asking: {
      on: {
        Chosen: ({ userId }, { model }) => ({
          model: { ...model, chosen: userId },
        }),
        ScopeTicked: ({ name, allowed }, { model }) => ({
          model: {
            ...model,
            refused: allowed
              ? model.refused.filter((each) => each !== name)
              : [...model.refused, name],
          },
        }),
        Allowed: ({ userId, note }, { model, data }) => {
          const request = readyOf(data.page.value)?.request;
          return request?._tag === 'Found' &&
            !allowsNothing(request, model.refused)
            ? {
                state: { _tag: 'Answering', accept: true },
                command: answer({
                  query: request.query,
                  userId,
                  accept: true,
                  scopes: allowedOf(request, model.refused).map(
                    ({ name }) => name,
                  ),
                  note,
                }),
              }
            : {};
        },
        Refused: ({ userId }, { data }) => {
          const request = readyOf(data.page.value)?.request;
          return request?._tag === 'Found'
            ? {
                state: { _tag: 'Answering', accept: false },
                command: answer({
                  query: request.query,
                  userId,
                  accept: false,
                  scopes: [],
                  note: '',
                }),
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
