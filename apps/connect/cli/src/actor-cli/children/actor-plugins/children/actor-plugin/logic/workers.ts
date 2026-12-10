import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { belowMinimum, SERVER_FILE } from '@kestack/connect-protocol/package';
import {
  Runner,
  type Running,
} from '../../../../../../services/runner/contract/index.js';
import { Store } from '../../../../../../services/store/contract/index.js';
import { type PluginShape, READY_WITHIN } from './shared/index.js';

type Self = SelfOf<typeof PluginShape>;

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
    const runners = yield* Runner;
    const store = yield* Store;
    const { model } = yield* self.get;
    const runner = runners.runner(model.runner);
    const available = yield* runner.available;
    if (available._tag === 'Unavailable') return available.why;
    if (belowMinimum(model.cli, model.minCli))
      return `${model.version} needs CLI ${model.minCli} or newer, and this is ${model.cli}: update the CLI with \`npm i -g @kestack/connect@latest\``;
    const begun = yield* runners.begin({
      home: model.home,
      version: model.version,
      tables: model.tables,
      fresh: model.fresh,
    });
    if (begun.setAside.length > 0)
      yield* Effect.logWarning(
        `${model.plugin} ${model.version} starts its tables afresh: its database is set aside as ${begun.setAside.join(', ')}`,
      );
    if (model.fresh) yield* Effect.ignore(store.unforce(model.plugin));
    const port = yield* runners.port;
    return { runner, port, token: newToken() };
  }).pipe(
    Effect.catch((failed) =>
      Effect.succeed('why' in failed ? failed.why : failed.message),
    ),
  );

const run = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const id = model.plugin;
    yield* Effect.log(`Preparing ${id} ${model.version} on ${model.runner}`);
    const prepared = yield* prepare(self);
    if (typeof prepared === 'string') {
      yield* Effect.logWarning(`${id} cannot run: ${prepared}`);
      return yield* self.send({ _tag: 'StartFailed', why: prepared });
    }
    const { runner, port, token } = prepared;
    yield* self.send({ _tag: 'Prepared', port, token });
    const started = yield* Effect.result(
      runner.start({
        id: `${model.computer}/${id}`,
        file: join(model.folder, SERVER_FILE),
        data: model.home.data,
        computer: model.computerId,
        port,
        hostPort: props.hostPort ?? 0,
        token,
        credential: props.credential,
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

export const workers: WorkersOf<typeof PluginShape> = {
  run: {
    while: ({ state, props }) =>
      props.hostPort !== null &&
      (state._tag === 'Preparing' ||
        state._tag === 'Starting' ||
        state._tag === 'Ready'),
    run,
  },
};
