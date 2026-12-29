import { appendFileSync, writeFileSync } from 'node:fs';
import { Cause, Effect, Option } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Addresses } from '../../../../../addresses/contract/index.js';
import { Browsers } from '../../../../../browsers/contract/index.js';
import { Builds } from '../../../../../builds/contract/index.js';
import { Processes } from '../../../../../processes/contract/index.js';
import { Secrets } from '../../../../../secrets/contract/index.js';
import type { InstanceShape, Plan } from './shape.js';

type Self = SelfOf<typeof InstanceShape>;

const LONGEST_WAIT = '30 seconds';

const envWithSecrets = ({ project, env, secrets }: Plan) =>
  Effect.map(
    Effect.flatMap(Secrets, (kept) => kept.read(project)),
    (values) => ({
      ...env,
      ...Object.fromEntries(
        Object.entries(secrets).map(([name, secret]) => [
          name,
          values[secret] ?? '',
        ]),
      ),
    }),
  );

const say = (log: string, line: string) =>
  Effect.sync(() => appendFileSync(log, `${line}\n`));

const waitForOthers = ({ log, waitsFor }: Plan) =>
  Effect.forEach(
    waitsFor,
    ({ app, port }) =>
      Effect.gen(function* () {
        const addresses = yield* Addresses;
        yield* say(log, `Waiting for ${app} to answer`);
        const answered = yield* Effect.timeoutOption(
          addresses.waitUntilOpen(port),
          LONGEST_WAIT,
        );
        if (Option.isNone(answered))
          yield* say(log, `${app} doesn’t answer yet. Starting anyway`);
      }),
    { discard: true },
  );

const followAnswering = (self: Self, { address, webApp }: Plan) =>
  Effect.gen(function* () {
    if (address !== null)
      yield* Effect.flatMap(Addresses, ({ waitUntilOpen }) =>
        waitUntilOpen(address.port),
      );
    if (webApp !== null)
      yield* Effect.flatMap(Browsers, ({ reloadAll }) =>
        reloadAll(webApp.folder),
      );
    yield* self.send({ _tag: 'Answered' });
  });

const buildAndRun = (self: Self, plan: Plan) =>
  Effect.gen(function* () {
    const { app, folder, log, build, run, address, worktree } = plan;
    const processes = yield* Processes;
    const builds = yield* Builds;
    const addresses = yield* Addresses;
    const env = yield* envWithSecrets(plan);
    yield* Effect.sync(() => writeFileSync(log, ''));
    if (build === null) yield* waitForOthers(plan);
    else {
      const code = yield* builds.ifChanged({
        worktree,
        app,
        from: JSON.stringify([build, folder, env]),
        rebuild: plan.rebuild,
        play: plan.play,
      })(
        Effect.andThen(
          waitForOthers(plan),
          Effect.andThen(
            say(log, `$ ${build}`),
            processes.command({ command: build, folder, env, log }),
          ),
        ),
      );
      if (code === 'Unchanged') {
        yield* say(log, 'Built already, and no code changed since');
        yield* waitForOthers(plan);
      } else if (code !== 0) return `The build failed, with code ${code}.`;
    }
    if (address !== null) yield* addresses.open(address);
    yield* self.send({ _tag: 'Built' });
    yield* Effect.forkScoped(followAnswering(self, plan));
    if (run._tag === 'Command') {
      yield* say(log, `$ ${run.command}`);
      const { command } = run;
      const code = yield* processes.command({
        command,
        folder,
        env: { ...env, ...run.env },
        log,
      });
      return `It stopped by itself, with code ${code}.`;
    }
    yield* say(log, `Serving ${run.files}`);
    return yield* processes.staticSite({
      files: run.files,
      host: address?.host ?? null,
      port: address?.port ?? 0,
      routes: run.routes,
      certificate: yield* addresses.certificate,
    });
  }).pipe(
    Effect.scoped,
    Effect.catch(({ message }) => Effect.succeed(message)),
    Effect.catchDefect((defect) =>
      Effect.succeed(Cause.pretty(Cause.die(defect))),
    ),
  );

export const live = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const problem = yield* Effect.raceFirst(
      buildAndRun(self, model.plan),
      Effect.as(
        self.until(({ state }) => state._tag === 'Stopping'),
        null,
      ),
    );
    if (problem !== null)
      yield* Effect.ignoreCause(say(model.plan.log, problem));
    yield* self.send({ _tag: 'Ended', problem });
  });

export const settle = (self: Self) =>
  Effect.asVoid(
    self.until(
      ({ state }) => state._tag !== 'Building' && state._tag !== 'Stopping',
    ),
  );

export const answer = (self: Self) =>
  Effect.asVoid(
    self.until(({ state }) =>
      state._tag === 'Running'
        ? state.isAnswering
        : state._tag === 'Stopped' || state._tag === 'Failed',
    ),
  );

export const stop = (self: Self) =>
  Effect.gen(function* () {
    yield* self.send({ _tag: 'StopAsked' });
    yield* Effect.asVoid(
      self.until(
        ({ state }) => state._tag === 'Stopped' || state._tag === 'Failed',
      ),
    );
  });
