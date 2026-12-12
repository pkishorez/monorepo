import { Duration, Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import {
  formatBodySummary,
  LiveStatus,
  progressRatio,
  type LiveStatusEntry,
  type LiveStatusSupport,
} from '@kestack/plugin-live-status';
import {
  ALL_DEMO_IDS,
  SCENARIOS,
  scenarioById,
  type ScenarioId,
} from './live-status-scenarios.ts';
import { about } from './shared/metadata/index.ts';
import { SupportShown } from './shared/records/index.ts';

export const LIVE_STATUS_DELAYS = [2, 0] as const;

const ScenarioIdSchema = Schema.Literals([
  'long-file',
  'five-files',
  'unknown-size',
  'focus-timer',
  'active-threads',
  'timers-and-threads',
  'mixed-heavy',
  'pause-and-fail',
]);

const LiveStatusItem = Schema.Struct({
  id: Schema.String,
  group: Schema.NullOr(Schema.String),
  title: Schema.String,
  subtitle: Schema.NullOr(Schema.String),
  state: Schema.Literals(['active', 'paused', 'done', 'failed']),
  kind: Schema.Literals(['progress', 'status', 'timer', 'list']),
  progress: Schema.NullOr(Schema.Number),
  indeterminate: Schema.Boolean,
  timerAt: Schema.NullOr(Schema.Number),
  summary: Schema.String,
});

const RunStatus = Schema.Struct({
  key: Schema.String,
  scenarioId: ScenarioIdSchema,
  phase: Schema.Literals(['arming', 'running']),
  secondsLeft: Schema.Number,
  totalSeconds: Schema.Number,
});

const toItem = (entry: LiveStatusEntry) => {
  const ratio =
    entry.body.kind === 'progress'
      ? progressRatio(entry.body.current, entry.body.total)
      : null;
  return {
    id: entry.id,
    group: entry.group,
    title: entry.title,
    subtitle: entry.subtitle,
    state: entry.state,
    kind: entry.body.kind,
    progress: ratio,
    indeterminate:
      entry.body.kind === 'progress' &&
      ratio === null &&
      entry.state === 'active',
    timerAt: entry.body.kind === 'timer' ? entry.body.at : null,
    summary: formatBodySummary(entry),
  };
};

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

const clearAllStatuses = Command.make('clearAllStatuses', {
  run: () =>
    LiveStatus.use((service) =>
      Effect.gen(function* () {
        const current = yield* service.list;
        const ids = new Set([
          ...ALL_DEMO_IDS,
          ...current.map((entry) => entry.id),
        ]);
        for (const id of ids) {
          yield* service.end({ id }).pipe(Effect.ignore);
        }
      }),
    ).pipe(Effect.as({ _tag: 'Settled' as const })),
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
    delaySeconds: Schema.Literals(LIVE_STATUS_DELAYS),
    run: Schema.NullOr(RunStatus),
    runSeq: Schema.Number,
    failure: Schema.NullOr(Schema.String),
  },
  message: {
    SupportRead: { support: SupportShown },
    EntriesChanged: { entries: Schema.Array(LiveStatusItem) },
    AllowPressed: {},
    DelayPicked: { delaySeconds: Schema.Literals(LIVE_STATUS_DELAYS) },
    ScenarioStarted: { scenarioId: ScenarioIdSchema },
    ScenarioStopped: {},
    RunProgressed: {
      key: Schema.String,
      phase: Schema.Literals(['arming', 'running']),
      secondsLeft: Schema.Number,
    },
    RunFinished: { key: Schema.String },
    Ended: { id: Schema.String },
    ClearedAll: {},
    Settled: {},
    Failed: { reason: Schema.String },
  },
});

export const LiveStatusLive = LiveStatusPage.build({
  init: () => ({
    model: {
      support: null,
      entries: [],
      delaySeconds: 2,
      run: null,
      runSeq: 0,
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
    scenario: {
      each: ({ model }) => (model.run === null ? [] : [model.run.key]),
      run: (self, runKey) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const active = model.run;
          if (active === null || active.key !== runKey) return;
          const spec = scenarioById(active.scenarioId);
          if (spec === undefined) return;
          const service = yield* LiveStatus;

          for (const id of ALL_DEMO_IDS) {
            if (!spec.entryIds.includes(id)) {
              yield* service.end({ id }).pipe(Effect.ignore);
            }
          }

          const startedAt = Date.now();
          const initialFrames = spec.frame(0, spec.durationSeconds, startedAt);
          for (const entry of initialFrames) {
            yield* service.upsert(entry).pipe(Effect.ignore);
          }

          for (let wait = model.delaySeconds; wait > 0; wait--) {
            yield* self.send({
              _tag: 'RunProgressed',
              key: runKey,
              phase: 'arming',
              secondsLeft: wait,
            });
            yield* Effect.sleep(Duration.seconds(1));
          }

          const tickStart = Date.now();
          for (let step = 1; step <= spec.durationSeconds; step++) {
            yield* self.send({
              _tag: 'RunProgressed',
              key: runKey,
              phase: 'running',
              secondsLeft: spec.durationSeconds - step + 1,
            });
            const entries = spec.frame(step, spec.durationSeconds, tickStart);
            for (const entry of entries) {
              yield* service.upsert(entry).pipe(Effect.ignore);
            }
            if (step < spec.durationSeconds) {
              yield* Effect.sleep(Duration.seconds(1));
            }
          }

          yield* Effect.sleep(Duration.millis(1800));
          for (const id of spec.entryIds) {
            yield* service.end({ id }).pipe(Effect.ignore);
          }
          yield* self.send({ _tag: 'RunFinished', key: runKey });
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
    DelayPicked: ({ delaySeconds }) => ({ model: { delaySeconds } }),
    ScenarioStarted: ({ scenarioId }, { model }) => {
      const spec = scenarioById(scenarioId);
      const nextSeq = model.runSeq + 1;
      const key = `${scenarioId}:${nextSeq}`;
      const duration = spec?.durationSeconds ?? 10;
      return {
        model: {
          runSeq: nextSeq,
          failure: null,
          run: {
            key,
            scenarioId,
            phase: model.delaySeconds > 0 ? 'arming' : 'running',
            secondsLeft: model.delaySeconds > 0 ? model.delaySeconds : duration,
            totalSeconds: duration,
          },
        },
      };
    },
    ScenarioStopped: () => ({
      model: { run: null, failure: null },
      command: clearAllStatuses(),
    }),
    RunProgressed: ({ key, phase, secondsLeft }, { model }) =>
      model.run !== null && model.run.key === key
        ? {
            model: {
              run: { ...model.run, phase, secondsLeft },
            },
          }
        : {},
    RunFinished: ({ key }, { model }) =>
      model.run !== null && model.run.key === key
        ? { model: { run: null } }
        : {},
    Ended: ({ id }) => ({
      model: { failure: null },
      command: endStatus({ id }),
    }),
    ClearedAll: () => ({
      model: { run: null, failure: null },
      command: clearAllStatuses(),
    }),
    Settled: () => ({}),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});

export { SCENARIOS };
export type { ScenarioId };
