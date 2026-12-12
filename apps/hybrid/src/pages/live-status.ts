import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  formatBodySummary,
  LiveStatus,
  type LiveStatusEntry,
  type LiveStatusSupport,
} from '@kestack/plugin-live-status';
import { about } from './shared/metadata/index.ts';
import { SupportShown } from './shared/records/index.ts';

const LiveStatusItem = Schema.Struct({
  id: Schema.String,
  group: Schema.NullOr(Schema.String),
  title: Schema.String,
  subtitle: Schema.NullOr(Schema.String),
  state: Schema.Literals(['active', 'paused', 'done', 'failed']),
  summary: Schema.String,
});

const toItem = (entry: LiveStatusEntry) => ({
  id: entry.id,
  group: entry.group,
  title: entry.title,
  subtitle: entry.subtitle,
  state: entry.state,
  summary: formatBodySummary(entry),
});

const shown = (support: LiveStatusSupport): SupportShown => {
  switch (support._tag) {
    case 'Live':
      return { level: 'ready', variant: support._tag, detail: support.via };
    case 'Fallback':
      return {
        level: 'limited',
        variant: support._tag,
        detail: support.reason,
      };
    case 'NeedsPermission':
      return {
        level: 'permission',
        variant: support._tag,
        detail: 'Not asked yet',
      };
  }
};

const requestPermission = Command.make('requestPermission', {
  run: () =>
    Effect.gen(function* () {
      const service = yield* LiveStatus;
      const current = yield* service.support;
      const after =
        current._tag === 'NeedsPermission' ? yield* current.request : current;
      return { _tag: 'SupportRead' as const, support: shown(after) };
    }),
});

const upsertThreads = Command.make('upsertThreads', {
  args: Schema.Struct({ count: Schema.Number }),
  run: ({ count }) =>
    LiveStatus.use((service) =>
      service.upsert({
        id: 'threads:active',
        title: 'Active threads',
        subtitle: count === 1 ? '1 thread running' : `${count} threads running`,
        icon: 'activity',
        state: 'active',
        body: {
          kind: 'status',
          badge: `${count} active`,
          lines: ['Background downloads', 'OPFS file store'],
        },
        deepLink: '/live-status',
      }),
    ).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: error.message }),
      ),
    ),
});

const startTimer = Command.make('startTimer', {
  args: Schema.Struct({ seconds: Schema.Number }),
  run: ({ seconds }) =>
    LiveStatus.use((service) =>
      service.upsert({
        id: 'focus:timer',
        title: 'Focus session',
        subtitle: 'Counting down in Live Status',
        icon: 'timer',
        state: 'active',
        body: {
          kind: 'timer',
          mode: 'countdown',
          at: Date.now() + seconds * 1000,
        },
        deepLink: '/live-status',
      }),
    ).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: error.message }),
      ),
    ),
});

const upsertProgress = Command.make('upsertProgress', {
  args: Schema.Struct({ percent: Schema.Number }),
  run: ({ percent }) =>
    LiveStatus.use((service) =>
      service.upsert({
        id: 'job:sync',
        group: 'jobs',
        title: 'Syncing media library',
        subtitle: `${percent}% complete`,
        icon: 'sync',
        state: percent >= 100 ? 'done' : 'active',
        body: {
          kind: 'progress',
          current: percent,
          total: 100,
          unit: 'percent',
        },
        deepLink: '/live-status',
      }),
    ).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: error.message }),
      ),
    ),
});

const endStatus = Command.make('endStatus', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    LiveStatus.use((service) => service.end({ id })).pipe(
      Effect.as({ _tag: 'Settled' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'Failed' as const, reason: error.message }),
      ),
    ),
});

export const LiveStatusPage = Page.define({
  path: '/live-status',
  requires: [LiveStatus],
  metadata: about(
    '/live-status',
    'Live Status',
    'One unified live status across Dynamic Island, Lock Screen, Android Live Updates, Desktop Desk Island, and Web.',
  ),
  model: {
    support: Schema.NullOr(SupportShown),
    entries: Schema.Array(LiveStatusItem),
    threadCount: Schema.Number,
    jobPercent: Schema.Number,
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    SupportRead: { support: SupportShown },
    EntriesChanged: { entries: Schema.Array(LiveStatusItem) },
    AllowPressed: {},
    ThreadsUpdated: {},
    TimerStarted: {},
    ProgressStepped: {},
    Ended: { id: Schema.String },
    Settled: {},
    Failed: { reason: Schema.String },
  },
});

export const LiveStatusLive = LiveStatusPage.build({
  init: () => ({
    model: {
      support: null,
      entries: [],
      threadCount: 1,
      jobPercent: 25,
      failure: null,
    },
  }),
  workers: {
    watch: {
      run: (self) =>
        Effect.gen(function* () {
          const service = yield* LiveStatus;
          yield* self.send({
            _tag: 'SupportRead',
            support: shown(yield* service.support),
          });
          yield* self.send({
            _tag: 'EntriesChanged',
            entries: (yield* service.list).map(toItem),
          });
          yield* Stream.runForEach(service.changes, (entries) =>
            self.send({
              _tag: 'EntriesChanged',
              entries: entries.map(toItem),
            }),
          );
        }),
    },
  },
  on: {
    SupportRead: ({ support }) => ({ model: { support } }),
    EntriesChanged: ({ entries }) => ({ model: { entries } }),
    AllowPressed: () => ({
      model: { failure: null },
      command: requestPermission(),
    }),
    ThreadsUpdated: (_, { model }) => {
      const next = model.threadCount >= 5 ? 1 : model.threadCount + 1;
      return {
        model: { threadCount: next, failure: null },
        command: upsertThreads({ count: model.threadCount }),
      };
    },
    TimerStarted: () => ({
      model: { failure: null },
      command: startTimer({ seconds: 120 }),
    }),
    ProgressStepped: (_, { model }) => {
      const next = model.jobPercent >= 100 ? 25 : model.jobPercent + 25;
      return {
        model: { jobPercent: next, failure: null },
        command: upsertProgress({ percent: model.jobPercent }),
      };
    },
    Ended: ({ id }) => ({
      model: { failure: null },
      command: endStatus({ id }),
    }),
    Settled: () => ({}),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});
