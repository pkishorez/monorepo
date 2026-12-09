import { Clock, Effect, Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { BackgroundDownload } from '@kestack/capability-background-download';
import { BackgroundSync } from '@kestack/capability-background-sync';
import { Api } from '../../../apis/api/index.ts';
import { about } from '../metadata/index.ts';
import { freshId, runtime } from '../records/index.ts';
import { CASES } from './suite.ts';

/*
 * The Self-test: every case of the suite in turn against the real
 * services, each shown waiting, running, passed or failed, then the run
 * reported to the API Worker as `{ runId, platform, userAgent, results }`.
 * `/self-test?auto=1&run=<id>` starts it as the page opens, under that id,
 * so a script can open it on an emulator and read the report back. The
 * run is a Worker of the Running State: a reload during it starts over.
 */

/** The cases' names, in the order they run. */
export const CASE_NAMES = CASES.map(({ name }) => name);

const Outcome = Schema.TaggedUnion({
  Waiting: {},
  Running: {},
  Passed: { detail: Schema.String, ms: Schema.Number },
  Failed: { reason: Schema.String, ms: Schema.Number },
});

type Outcome = typeof Outcome.Type;

const Reported = Schema.TaggedUnion({
  Unsent: {},
  Sent: {},
  Unreported: { reason: Schema.String },
});

const waiting = CASES.map((): Outcome => ({ _tag: 'Waiting' }));

/** One case run and timed: it never fails. */
const attempt = (index: number, runId: string) =>
  Effect.gen(function* () {
    const started = yield* Clock.currentTimeMillis;
    const result = yield* Effect.result(CASES[index]!.run(runId));
    const ms = (yield* Clock.currentTimeMillis) - started;
    return result._tag === 'Success'
      ? ({ _tag: 'Passed', detail: result.success, ms } as const)
      : ({ _tag: 'Failed', reason: result.failure, ms } as const);
  });

export const SelfTest = Page.define({
  path: '/self-test',
  query: {
    auto: Schema.optionalKey(Schema.String),
    run: Schema.optionalKey(Schema.String),
  },
  requires: [BackgroundDownload, BackgroundSync, Api],
  metadata: about(
    '/self-test',
    'Self-test',
    'Every promise of the two background services checked on this device against the real API Worker, and reported.',
  ),
  model: {
    runId: Schema.NullOr(Schema.String),
    outcomes: Schema.Array(Outcome),
    reported: Reported,
    autoStarted: Schema.Boolean,
  },
  state: { Idle: {}, Running: {}, Finished: {} },
  message: {
    Started: Schema.Struct({}).annotate({
      description: 'Run every case again, under a new run id',
    }),
    AutoStarted: {},
    RunNamed: { runId: Schema.String },
    CaseStarted: { index: Schema.Number },
    CaseFinished: { index: Schema.Number, outcome: Outcome },
    RunReported: { reported: Reported },
  },
});

const setAt = <A>(list: ReadonlyArray<A>, index: number, value: A) =>
  list.map((each, at) => (at === index ? value : each));

export const SelfTestLive = SelfTest.build({
  init: () => ({
    state: { _tag: 'Idle' },
    model: {
      runId: null,
      outcomes: waiting,
      reported: { _tag: 'Unsent' },
      autoStarted: false,
    },
  }),
  on: {
    Started: (_, { state }) =>
      state._tag === 'Running'
        ? {}
        : {
            state: { _tag: 'Running' },
            model: {
              runId: null,
              outcomes: waiting,
              reported: { _tag: 'Unsent' },
            },
          },
  },
  states: {
    Idle: {
      workers: {
        auto: {
          while: ({ props, model }) =>
            props.query.auto === '1' && !model.autoStarted,
          run: (self) => self.send({ _tag: 'AutoStarted' }),
        },
      },
      on: {
        AutoStarted: (_, { props }) => ({
          state: { _tag: 'Running' },
          model: {
            runId: props.query.run ?? null,
            outcomes: waiting,
            reported: { _tag: 'Unsent' },
            autoStarted: true,
          },
        }),
      },
    },
    Running: {
      workers: {
        suite: {
          run: (self) =>
            Effect.gen(function* () {
              const { model } = yield* self.get;
              const runId = model.runId ?? (yield* freshId('run'));
              yield* self.send({ _tag: 'RunNamed', runId });
              const results: Array<{ readonly name: string } & Outcome> = [];
              for (const [index, { name }] of CASES.entries()) {
                yield* self.send({ _tag: 'CaseStarted', index });
                const outcome = yield* attempt(index, runId);
                results.push({ name, ...outcome });
                yield* self.send({ _tag: 'CaseFinished', index, outcome });
              }
              const { platform } = yield* runtime;
              const reported = yield* (yield* Api)
                .report({
                  runId,
                  platform: `${platform.shell}/${platform.os}`,
                  userAgent: navigator.userAgent,
                  results,
                })
                .pipe(
                  Effect.as({ _tag: 'Sent' } as const),
                  Effect.catch((error) =>
                    Effect.succeed({
                      _tag: 'Unreported',
                      reason: error.message,
                    } as const),
                  ),
                );
              yield* self.send({ _tag: 'RunReported', reported });
            }),
        },
      },
      on: {
        RunNamed: ({ runId }) => ({ model: { runId } }),
        CaseStarted: ({ index }, { model }) => ({
          model: {
            outcomes: setAt(model.outcomes, index, { _tag: 'Running' }),
          },
        }),
        CaseFinished: ({ index, outcome }, { model }) => ({
          model: { outcomes: setAt(model.outcomes, index, outcome) },
        }),
        RunReported: ({ reported }) => ({
          state: { _tag: 'Finished' },
          model: { reported },
        }),
      },
    },
  },
});
