import { randomBytes } from 'node:crypto';
import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { belowMinimum } from '@kestack/connect-plugin/release-log';
import {
  Plugins,
  type Running,
} from '../../../../../../services/plugins/contract/index.js';
import { type InstanceShape, READY_WITHIN } from './shared/index.js';

type Self = SelfOf<typeof InstanceShape>;

const newToken = () => randomBytes(32).toString('base64url');

const said = (self: Self, running: Running) =>
  self.changes.pipe(
    Stream.map(({ props }) => props.said),
    Stream.filter((status) => status !== null),
    Stream.changes,
    Stream.runForEach((status) =>
      Effect.flatMap(running.tail, (log) =>
        self.send({ _tag: 'StatusSet', status, log: [...log] }),
      ),
    ),
  );

const exited = (self: Self, running: Running) =>
  Effect.flatMap(running.exited, ({ code, log }) =>
    self.send({ _tag: 'Exited', code, log: [...log] }),
  );

const readiness = (self: Self, running: Running) =>
  Effect.sleep(READY_WITHIN).pipe(
    Effect.andThen(self.get),
    Effect.flatMap(({ state }) =>
      state._tag === 'Starting'
        ? Effect.flatMap(running.tail, (log) =>
            self.send({ _tag: 'TimedOut', log: [...log] }),
          )
        : Effect.void,
    ),
  );

const prepare = (self: Self) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const { model } = yield* self.get;
    const runner = plugins.runner(model.runner);
    const available = yield* runner.available;
    if (available._tag === 'Unavailable') return available.why;
    if (belowMinimum(model.version, model.release.minConnect))
      return `This Release needs ke-connect ${model.release.minConnect} or newer, and this is ${model.version}: update ke-connect with \`npm i -g @kestack/connect@latest\``;
    const { file, uses } = yield* plugins.release({
      plugin: model.plugin,
      release: model.release,
      runner: model.runner,
    });
    const port = yield* plugins.port;
    return { runner, file, uses, port, token: newToken() };
  }).pipe(Effect.catch((failed) => Effect.succeed(failed.why)));

const run = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const id = `${model.plugin}/${model.name}`;
    yield* Effect.log(
      `Preparing ${id} ${model.release.hash.slice(0, 12)} on ${model.runner}`,
    );
    const prepared = yield* prepare(self);
    if (typeof prepared === 'string') {
      yield* Effect.logWarning(`${id} cannot run: ${prepared}`);
      return yield* self.send({ _tag: 'StartFailed', why: prepared });
    }
    const { runner, file, uses, port, token } = prepared;
    yield* self.send({ _tag: 'Prepared', port, token, uses });
    const started = yield* Effect.result(
      runner.start({
        id: `${model.computer}/${id}`,
        file,
        data: model.home.data,
        assets: model.assets,
        port,
        hostPort: props.hostPort ?? 0,
        token,
        log: model.home.log,
      }),
    );
    if (started._tag === 'Failure')
      return yield* self.send({
        _tag: 'StartFailed',
        why: started.failure.why,
      });
    const running = started.success;
    yield* Effect.all(
      [exited(self, running), said(self, running), readiness(self, running)],
      { concurrency: 'unbounded', discard: true },
    );
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof InstanceShape> = {
  run: {
    while: ({ state, props }) =>
      props.hostPort !== null &&
      (state._tag === 'Preparing' ||
        state._tag === 'Starting' ||
        state._tag === 'Ready'),
    run,
  },
};
