import { Cause, Duration, Effect, Schedule, Stream } from 'effect';
import { Processes } from '@kestack/cli-platform';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import { AppTools } from '../../../../../services/app-tools/contract/index.ts';
import type { AppShape } from './shape.ts';
import { listeningPort, currentStart, waitAfter } from './shared/index.ts';

type Self = SelfOf<typeof AppShape>;

const PASSED_ON = ['PATH', 'HOME', 'LANG', 'TMPDIR'];

const sleep = (millis: number) => Effect.sleep(Duration.millis(millis));

const refused = (why: string) => Effect.fail({ _tag: 'Refused', why } as const);

const reason = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

export const download = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const { server } = props;
    const { sha256 } = server;
    yield* sleep(waitAfter(model.pace, model.downloads));
    yield* (yield* AppFiles).install({ id: model.id, server }).pipe(
      Effect.flatMap((file) => self.send({ _tag: 'Downloaded', sha256, file })),
      Effect.catchCause((cause) =>
        self.send({ _tag: 'DownloadFailed', sha256, why: reason(cause) }),
      ),
    );
  });

export const run = (self: Self) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (state._tag !== 'Starting' && state._tag !== 'Running') return;
    const { start, file } = state;
    const why = yield* Effect.gen(function* () {
      yield* (yield* AppFiles).holdData(model.id);
      const apps = yield* Processes;
      const port = state.port ?? (yield* apps.freePort);
      yield* self.send({ _tag: 'Launched', start, port });
      const pass = yield* (yield* AppKeys).pass({ id: model.id, start });
      const { ended } = yield* apps.start({
        name: model.id,
        file,
        env: { CONNECT_URL: model.connect, APP_PASS: pass },
        passOn: PASSED_ON,
        stopWithin: '10 seconds',
      });
      return yield* ended;
    }).pipe(Effect.catchCause((cause) => Effect.succeed(Cause.pretty(cause))));
    yield* self.send({ _tag: 'Ended', start, why });
  });

const UNTIL_IT_LISTENS = Schedule.exponential('50 millis').pipe(
  Schedule.upTo({ times: 11 }),
);

export const listTools = (self: SelfOf<typeof AppShape, 'Running'>) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const { start, port } = state;
    const tools = yield* (yield* AppTools)
      .list({ id: model.id, start, port })
      .pipe(
        Effect.retry(UNTIL_IT_LISTENS),
        Effect.catchCause((cause) =>
          Effect.as(
            Effect.logWarning(`${model.id} offers an AI nothing`, cause),
            [],
          ),
        ),
      );
    yield* self.send({ _tag: 'ToolsListed', start, tools });
  });

export const restart = (self: SelfOf<typeof AppShape, 'Crashed'>) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* sleep(waitAfter(model.pace, model.crashes));
    yield* self.send({ _tag: 'RestartWaited' });
  });

const startPassed = (self: Self, pass: string) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const start = currentStart(state);
    const isPass =
      start !== null &&
      (yield* (yield* AppKeys).isPass({ id: model.id, start }, pass));
    return isPass
      ? start
      : yield* refused(`This pass does not start ${model.id} now`);
  });

export const operations = {
  setup: (self, { pass }) =>
    Effect.gen(function* () {
      const start = yield* startPassed(self, pass);
      const { model, state } = yield* self.until(
        ({ state }) =>
          listeningPort(state, start) !== null || currentStart(state) !== start,
      );
      const port = listeningPort(state, start);
      if (port === null) return yield* refused(`${model.id} was started again`);
      yield* self.send({ _tag: 'Subscribed', start });
      const dataFolder = yield* (yield* AppFiles)
        .dataFolder(model.id)
        .pipe(
          Effect.catchTag('AppFilesFailed', ({ message }) => refused(message)),
        );
      const key = yield* (yield* AppKeys).key({ id: model.id, start });
      return yield* Stream.concat(
        Stream.succeed({ port, key, dataFolder }),
        Stream.never,
      ).pipe(
        Stream.interruptWhen(
          self.until(({ state }) => currentStart(state) !== start),
        ),
        Stream.toQueue({ capacity: 'unbounded' }),
      );
    }),
  report: (self, { pass, why }) =>
    Effect.gen(function* () {
      const start = yield* startPassed(self, pass);
      yield* self.send({ _tag: 'Reported', start, why });
    }),
} satisfies OperationsOf<typeof AppShape>;
