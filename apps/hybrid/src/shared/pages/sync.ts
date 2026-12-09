import { Effect, Schedule, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { BackgroundSync } from '@kestack/capability-background-sync';
import { Api } from '../../apis/api/index.ts';
import { about } from './metadata/index.ts';
import {
  JobRecord,
  SupportShown,
  backgroundShown,
  freshId,
  upsert,
} from './records/index.ts';

/*
 * The Sync page: a note put in the BackgroundSync outbox as a POST to the
 * API Worker, which the service sends when it can, retrying until the
 * Worker accepts it. Two switches make the Worker refuse the first tries,
 * with a 503 to retry or a 400 to give up on. Beside the outbox, what the
 * Worker received, by Idempotency-Key: a key delivered more than once is
 * a duplicate the key caught.
 */

export const FAILS = [0, 1, 2, 3] as const;

const Receipt = Schema.Struct({
  key: Schema.String,
  attempts: Schema.Number,
  deliveries: Schema.Number,
  body: Schema.NullOr(Schema.String),
  firstAt: Schema.Number,
  lastAt: Schema.Number,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const enqueue = Command.make('enqueue', {
  args: Schema.Struct({
    note: Schema.String,
    fail: Schema.Literals(FAILS),
    status: Schema.Literals([503, 400]),
  }),
  run: ({ note, fail, status }) =>
    Effect.gen(function* () {
      const job = yield* (yield* BackgroundSync).enqueue({
        id: yield* freshId('note'),
        url: (yield* Api).sync(fail, status),
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          note: note || `A note at ${new Date().toISOString()}`,
        }),
      });
      return { _tag: 'JobChanged' as const, job };
    }).pipe(
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Refused' as const, reason: error.message }),
      ),
    ),
});

const flush = Command.make('flush', {
  run: () =>
    BackgroundSync.use((service) => service.flush).pipe(
      Effect.as({ _tag: 'Settled' as const }),
    ),
});

const forget = Command.make('forget', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    BackgroundSync.use((service) => service.remove(id)).pipe(
      Effect.as({ _tag: 'JobForgot' as const, id }),
    ),
});

const reset = Command.make('reset', {
  run: () =>
    Api.use((api) => api.reset).pipe(
      Effect.as({ _tag: 'ReceivedListed' as const, received: [] }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Refused' as const, reason: error.message }),
      ),
    ),
});

export const Sync = Page.define({
  path: '/sync',
  requires: [BackgroundSync, Api],
  metadata: about(
    '/sync',
    'Sync',
    'An outbox that sends each note once the network allows, retries what the server refuses for now, and lets the server drop repeats.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    note: Schema.String,
    fail: Schema.Literals(FAILS),
    status: Schema.Literals([503, 400]),
    jobs: Schema.Array(JobRecord),
    received: Schema.NullOr(Schema.Array(Receipt)),
    refused: Schema.NullOr(Schema.String),
  },
  message: {
    SupportRead: { support: SupportShown },
    NoteTyped: asked(
      { note: Schema.String },
      'Change the note the next job sends',
    ),
    FailPicked: asked(
      { fail: Schema.Literals(FAILS) },
      "Make the API Worker refuse the next job's first tries, this many of them",
    ),
    StatusPicked: asked(
      { status: Schema.Literals([503, 400]) },
      'Refuse with 503, which the outbox retries, or 400, which it gives up on',
    ),
    Enqueued: asked(
      {},
      'Put the note in the outbox as a POST to the API Worker',
    ),
    Flushed: asked(
      {},
      'Try every pending job now, without waiting for its backoff',
    ),
    JobRemoved: asked({ id: Schema.String }, 'Take a job out of the outbox'),
    ServerReset: asked({}, 'Make the API Worker forget every key it received'),
    JobsListed: { jobs: Schema.Array(JobRecord) },
    JobChanged: { job: JobRecord },
    JobForgot: { id: Schema.String },
    ReceivedListed: { received: Schema.Array(Receipt) },
    Settled: {},
    Refused: { reason: Schema.String },
  },
});

export const SyncLive = Sync.build({
  init: () => ({
    model: {
      support: null,
      note: '',
      fail: 0,
      status: 503,
      jobs: [],
      received: null,
      refused: null,
    },
  }),
  workers: {
    support: {
      run: (self) =>
        BackgroundSync.use((service) => service.support).pipe(
          Effect.flatMap((support) =>
            self.send({
              _tag: 'SupportRead',
              support: backgroundShown(support),
            }),
          ),
        ),
    },
    outbox: {
      run: (self) =>
        Effect.gen(function* () {
          const service = yield* BackgroundSync;
          yield* self.send({ _tag: 'JobsListed', jobs: yield* service.list });
          yield* Stream.runForEach(service.changes, (job) =>
            self.send({ _tag: 'JobChanged', job }),
          );
        }),
    },
    // What the Worker received, read again every two seconds while the page is open.
    server: {
      run: (self) =>
        Api.use((api) => api.received).pipe(
          Effect.flatMap((received) =>
            self.send({ _tag: 'ReceivedListed', received }),
          ),
          Effect.ignore,
          Effect.repeat(Schedule.spaced('2 seconds')),
        ),
    },
  },
  on: {
    SupportRead: ({ support }) => ({ model: { support } }),
    NoteTyped: ({ note }) => ({ model: { note } }),
    FailPicked: ({ fail }) => ({ model: { fail } }),
    StatusPicked: ({ status }) => ({ model: { status } }),
    Enqueued: (_, { model }) => ({
      model: { note: '', refused: null },
      command: enqueue({
        note: model.note.trim(),
        fail: model.fail,
        status: model.status,
      }),
    }),
    Flushed: () => ({ command: flush() }),
    JobRemoved: ({ id }) => ({ command: forget({ id }) }),
    ServerReset: () => ({ command: reset() }),
    JobsListed: ({ jobs }) => ({ model: { jobs } }),
    JobChanged: ({ job }, { model }) => ({
      model: { jobs: upsert(model.jobs, job) },
    }),
    JobForgot: ({ id }, { model }) => ({
      model: { jobs: model.jobs.filter((each) => each.id !== id) },
    }),
    ReceivedListed: ({ received }) => ({ model: { received } }),
    Settled: () => ({}),
    Refused: ({ reason }) => ({ model: { refused: reason } }),
  },
});
