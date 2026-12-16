import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { Effect, Redacted, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { keyEnv } from '@kestack/connect-plugin-contract/shared';
import { HOST_API_GENERATION } from '@kestack/connect-plugin-contract/server';
import { SERVER_FILE } from '@kestack/connect-plugin-contract/package';
import {
  Runner,
  type Running,
} from '../../../../../../services/runner/contract/index.js';
import { Secrets } from '../../../../../../services/secrets/contract/index.js';
import {
  type PluginShape,
  READY_WITHIN,
  RESTARTS_AFTER,
} from './shared/index.js';

type Self = SelfOf<typeof PluginShape>;

const RECHECK_EVERY = '1 minute';

const newToken = () => randomBytes(32).toString('base64url');

const said = (self: Self, running: Running, token: string) =>
  Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
    Stream.map(({ props }) =>
      props.said?.token === token ? props.said.status : null,
    ),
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

const missing = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    if (model.runner === null) return [];
    const runner = (yield* Runner).runner(model.runner);
    const available = yield* runner.available;
    if (available._tag === 'Unavailable') return [available.why];
    if (!model.checks) return [];
    return yield* runner.checks(join(model.folder, SERVER_FILE));
  });

const envOf = (keys: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const secrets = yield* Secrets;
    const env: Record<string, string> = {};
    for (const name of keys) {
      const value = yield* Effect.orElseSucceed(secrets.get(name), () => null);
      if (value !== null) env[keyEnv(name)] = Redacted.value(value);
    }
    return env;
  });

const prepare = (self: Self) =>
  Effect.gen(function* () {
    const runners = yield* Runner;
    const { model } = yield* self.get;
    if (model.runner === null) return `${model.plugin} cannot run in Docker`;
    const runner = runners.runner(model.runner);
    if (model.hostApi !== null && model.hostApi > HOST_API_GENERATION)
      return `${model.version} was built for a newer CLI: update the CLI with \`npm i -g @kestack/connect@latest\``;
    if (model.hostApi !== HOST_API_GENERATION)
      return `${model.version} was built with an older kit: rebuild it with the current kit`;
    const lacks = yield* missing(self);
    if (lacks.length > 0) return { missing: [...lacks] };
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
    const folder = yield* runners.take({
      home: model.home,
      from: model.folder,
    });
    const env = yield* envOf(model.keys);
    const port = yield* runners.port;
    return { runner, port, token: newToken(), folder, env };
  }).pipe(
    Effect.catch((failed) =>
      Effect.succeed('why' in failed ? failed.why : failed.message),
    ),
  );

const run = (self: Self) =>
  Effect.gen(function* () {
    const { model, props } = yield* self.get;
    const id = model.plugin;
    yield* Effect.log(
      `Preparing ${id} ${model.version} on ${model.runner ?? 'no Runner'}`,
    );
    const prepared = yield* prepare(self);
    if (typeof prepared === 'string') {
      yield* Effect.logWarning(`${id} cannot run: ${prepared}`);
      return yield* self.send({ _tag: 'StartFailed', why: prepared });
    }
    if ('missing' in prepared) {
      yield* Effect.logWarning(
        `${id} needs setup: ${prepared.missing.join(' ')}`,
      );
      return yield* self.send({
        _tag: 'SetupFailed',
        missing: prepared.missing,
      });
    }
    const { runner, port, token, folder, env } = prepared;
    yield* self.send({ _tag: 'Prepared', port, token });
    const started = yield* Effect.result(
      runner.start({
        id: `${model.computer}/${id}`,
        file: join(folder, SERVER_FILE),
        data: model.home.data,
        computer: model.computerId,
        port,
        hostPort: props.hostPort ?? 0,
        token,
        credential: props.credential,
        log: model.home.log,
        env,
      }),
    );
    if (started._tag === 'Failure')
      return yield* self.send({
        _tag: 'StartFailed',
        why: started.failure.why,
      });
    const running = started.success;
    yield* Effect.all(
      [
        exited(self, running),
        said(self, running, token),
        readiness(self, running),
      ],
      { concurrency: 'unbounded', discard: true },
    );
  }).pipe(Effect.scoped);

const recheck = (self: Self) =>
  Effect.sleep(RECHECK_EVERY).pipe(
    Effect.andThen(missing(self)),
    Effect.flatMap((lacks) =>
      self.send(
        lacks.length === 0
          ? { _tag: 'SetupPassed' }
          : { _tag: 'SetupFailed', missing: [...lacks] },
      ),
    ),
    Effect.forever,
  );

const again = (self: Self) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.sleep(
      RESTARTS_AFTER[model.crashes - 1] ?? RESTARTS_AFTER.at(-1)!,
    ).pipe(Effect.andThen(self.send({ _tag: 'RestartDue' }))),
  );

export const workers: WorkersOf<typeof PluginShape> = {
  run: {
    while: ({ state, props }) =>
      props.hostPort !== null &&
      (state._tag === 'Preparing' ||
        state._tag === 'Starting' ||
        state._tag === 'Ready'),
    run,
  },
  recheck: {
    while: ({ state }) => state._tag === 'Failed' && state.setup,
    run: recheck,
  },
  again: { while: ({ state }) => state._tag === 'Crashed', run: again },
};
