import { join } from 'node:path';
import { Duration, Effect, Equal, Schedule, Stream } from 'effect';
import type { InstanceOf, SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { type Runner as Kind } from '@kestack/connect-plugin-contract/shared';
import {
  sameSecret,
  UnknownToken,
} from '@kestack/connect-plugin-contract/server';
import { SERVER_FILE } from '@kestack/connect-plugin-contract/package';
import {
  NoSuchPlugin,
  type OfPlugin,
} from '../../../../server/rpc/computer/contract/index.js';
import { Agents } from '../../../../services/agents/contract/index.js';
import { ForceRefused } from '../../../../server/rpc/control/contract/index.js';
import { Computer } from '../../../../services/computer/contract/index.js';
import { Control } from '../../../../services/control/contract/index.js';
import { Releases } from '../../../../services/releases/contract/index.js';
import { Runner } from '../../../../services/runner/contract/index.js';
import { Store } from '../../../../services/store/contract/index.js';
import {
  credentialOf,
  homeOf,
  listedOf,
  pluginKeys,
  pluginOfReleaseKey,
  type PluginsShape,
  releaseKeys,
  runnerFor,
  statusesOf,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];
type PluginsSelf = SelfOf<typeof PluginsShape>;
type RecoveringSelf = SelfOf<typeof PluginsShape, 'Recovering'>;
type RunningSelf = SelfOf<typeof PluginsShape, 'Running'>;

const listChanged = (data: Data) => {
  const next = listedOf(data.props.runs);
  return !Equal.equals(data.model.runs, next);
};

const listed = (self: PluginsSelf) =>
  Effect.flatMap(self.get, ({ props }) =>
    self.send({ _tag: 'PluginsListed', plugins: [...props.runs] }),
  );

const restartsAsked = (self: PluginsSelf) =>
  Effect.flatMap(self.get, ({ props }) =>
    self.send({ _tag: 'RestartsAsked', counts: props.restartsAsked }),
  );

const ownerOf = (model: Model, token: string): string | null => {
  for (const key of pluginKeys(model)) {
    const held = model.places[key]?.token;
    if (held !== undefined && sameSecret(token, held)) return key;
  }
  return null;
};

const HELD_CHECKS_EVERY = '1 minute';

type Checks = (
  kind: Kind,
  file: string,
) => Effect.Effect<ReadonlyArray<string>, never, Runner>;

const heldChecks = Effect.sync((): Checks => {
  let last: {
    readonly key: string;
    readonly answer: Effect.Effect<ReadonlyArray<string>>;
  } | null = null;
  return (kind, file) =>
    Effect.gen(function* () {
      const key = `${kind} ${file}`;
      if (last?.key !== key) {
        const runner = (yield* Runner).runner(kind);
        const answer = yield* Effect.cachedWithTTL(
          runner.checks(file),
          HELD_CHECKS_EVERY,
        );
        last = { key, answer };
      }
      return yield* last.answer;
    });
});

const checkOnce = (self: RunningSelf, plugin: string, checks: Checks) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const run = model.runs[plugin];
    if (run === undefined) return;
    const releases = yield* Releases;
    const runner = yield* Runner;
    const found = yield* Effect.result(releases.newest(plugin, run.source));
    if (found._tag === 'Failure') {
      yield* Effect.logWarning(
        `No Release of ${plugin} could be had: ${found.failure.why}`,
      );
      return yield* self.send({
        _tag: 'ReleaseFailed',
        plugin,
        why: found.failure.why,
      });
    }
    const release = found.success;
    const home = homeOf(model, plugin);
    const forced = model.forced.includes(plugin);
    const { last, breaks } = yield* runner.check({
      home,
      tables: release.tables,
    });
    const settles = breaks.length === 0 || release.version === last;
    const kind = runnerFor(run.runner, release.runs);
    const updating = last !== null && last !== release.version;
    const missing = !updating
      ? []
      : kind === null
        ? ['It cannot run in Docker.']
        : release.checks === true
          ? yield* checks(kind, join(release.folder, SERVER_FILE))
          : [];
    const kept =
      last === null || ((settles || forced) && missing.length === 0)
        ? null
        : yield* releases.kept(plugin, last);
    yield* self.send({
      _tag: 'ReleaseFound',
      plugin,
      release: { ...release },
      last,
      breaks: [...breaks],
      missing: [...missing],
      forced: forced && !settles,
      kept: kept === null ? null : { ...kept },
    });
  });

const release = (self: RunningSelf, key: string) =>
  Effect.flatMap(heldChecks, (checks) =>
    checkOnce(self, pluginOfReleaseKey(key), checks).pipe(
      Effect.andThen(
        Effect.flatMap(self.get, ({ model }) =>
          Effect.sleep(Duration.millis(model.releasesEvery)),
        ),
      ),
      Effect.forever,
    ),
  );

const HOST_AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const RECOVER_TRIES = 5;

const recover = (self: RecoveringSelf) =>
  Effect.flatMap(Store, (store) => store.forced).pipe(
    Effect.tapError((failed) =>
      Effect.logWarning(`${failed.message}; trying again`),
    ),
    Effect.retry({ schedule: HOST_AGAIN, times: RECOVER_TRIES }),
    Effect.catch((failed) =>
      Effect.as(
        Effect.logWarning(
          `${failed.message}: only the Plugins forced from now on are forced, and the ones kept before stay kept`,
        ),
        [] as ReadonlyArray<string>,
      ),
    ),
    Effect.flatMap((forced) =>
      self.send({ _tag: 'Recovered', forced: [...forced] }),
    ),
  );

const keep = (self: RunningSelf, key: string) => {
  const plugins: ReadonlyArray<string> = JSON.parse(key);
  return Effect.gen(function* () {
    const store = yield* Store;
    const { model } = yield* self.get;
    yield* store.keepForced({
      add: plugins.filter((plugin) => !model.stored.includes(plugin)),
      remove: model.stored.filter((plugin) => !plugins.includes(plugin)),
    });
  }).pipe(
    Effect.tapError((failed) =>
      Effect.logWarning(`${failed.message}; trying again`),
    ),
    Effect.retry(HOST_AGAIN),
    Effect.orDie,
    Effect.andThen(self.send({ _tag: 'ForcedKept', plugins: [...plugins] })),
  );
};

const FORCED_WITHIN = '10 seconds';

const forcing = (self: PluginsSelf, plugin: string) =>
  Effect.gen(function* () {
    const sent = yield* self.send({ _tag: 'ForceAsked', plugin });
    if (sent === 'refused')
      return yield* new ForceRefused({ why: 'The Plugins have stopped' });
    yield* self.until(
      ({ model }) =>
        model.stored.includes(plugin) || !model.forced.includes(plugin),
    );
  }).pipe(
    Effect.timeoutOrElse({
      duration: FORCED_WITHIN,
      orElse: () =>
        Effect.flatMap(self.get, ({ model }) =>
          model.forced.includes(plugin)
            ? Effect.logWarning(
                `${plugin} is forced, and kept in ke-connect.db once it answers`,
              )
            : Effect.fail(
                new ForceRefused({
                  why: `${plugin} could not be forced within ${FORCED_WITHIN}`,
                }),
              ),
        ),
    }),
  );

const control = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const held = yield* Control;
    yield* held.answerPlugins({ force: (plugin) => forcing(self, plugin) });
    return yield* Effect.never;
  }).pipe(Effect.scoped);

const moveDefaults = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const runner = yield* Runner;
    const { model } = yield* self.get;
    const { moved, left } = yield* runner.moveDefaults(model.home).pipe(
      Effect.tapError((failed) =>
        Effect.logWarning(`${failed.message}; trying again`),
      ),
      Effect.retry(HOST_AGAIN),
      Effect.orDie,
    );
    for (const path of moved)
      yield* Effect.log(`Moved ${path} up into its Plugin's folder`);
    for (const path of left)
      yield* Effect.logWarning(
        `Left ${path} alone: a Plugin runs once per Computer now, so only its default folder was kept`,
      );
  });

const host = (self: PluginsSelf) =>
  Effect.gen(function* () {
    yield* moveDefaults(self);
    const runner = yield* Runner;
    const agents = yield* Agents;
    const known = (token: string) =>
      Effect.flatMap(self.get, ({ model }) => {
        const key = ownerOf(model, token);
        return key === null
          ? Effect.fail(new UnknownToken())
          : Effect.succeed({ key, model });
      });
    const port = yield* runner
      .host({
        setStatus: (token, status) =>
          Effect.flatMap(known(token), ({ key }) =>
            self.send({ _tag: 'StatusSet', key, token, status }),
          ),
        credential: (token) =>
          Effect.map(known(token), ({ key, model }) =>
            credentialOf(model, key),
          ),
        models: (token) =>
          Effect.andThen(
            known(token),
            Effect.orElseSucceed(agents.models, () => []),
          ),
      })
      .pipe(
        Effect.tapError((failed) =>
          Effect.logWarning(`${failed.message}; trying again`),
        ),
        Effect.retry(HOST_AGAIN),
        Effect.orDie,
      );
    yield* Effect.log(`The Host API answers on port ${port}`);
    yield* self.send({ _tag: 'HostOpened', port });
    return yield* Effect.never;
  }).pipe(Effect.scoped);

const computer = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const api = yield* Computer;
    const { model } = yield* self.get;
    const socket = model.computerSocket;
    const known = ({ plugin }: OfPlugin) =>
      Effect.flatMap(self.get, ({ model: now }) =>
        Object.hasOwn(now.runs, plugin)
          ? Effect.succeed(now)
          : Effect.fail(new NoSuchPlugin({ plugin })),
      );
    const answering = yield* Effect.result(
      api.answer(socket, {
        reportNow: Effect.asVoid(self.send({ _tag: 'ReportRequested' })),
        statuses: Stream.concat(
          Stream.fromEffect(self.get),
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)),
        ).pipe(
          Stream.map(({ model: now }) => statusesOf(now)),
          Stream.changesWith((a, b) => Equal.equals(a, b)),
        ),
        logFile: (asked) =>
          Effect.map(known(asked), (now) => homeOf(now, asked.plugin).log),
        restart: (asked) =>
          Effect.andThen(
            known(asked),
            Effect.asVoid(
              self.send({ _tag: 'RestartRequested', plugin: asked.plugin }),
            ),
          ),
      }),
    );
    if (answering._tag === 'Failure')
      return yield* Effect.logWarning(answering.failure.message);
    yield* Effect.log(`The Computer API answers on ${socket}`);
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof PluginsShape> = {
  listed: {
    each: (data) =>
      listChanged(data) ? [JSON.stringify(listedOf(data.props.runs))] : [],
    run: listed,
  },
  restartsAsked: {
    each: ({ model, props }) =>
      Equal.equals(model.restartsAsked, props.restartsAsked)
        ? []
        : [JSON.stringify(props.restartsAsked)],
    run: restartsAsked,
  },
  host: { run: host },
  computer: { run: computer },
  control: { run: control },
};

export const recoveringWorkers: WorkersOf<typeof PluginsShape, 'Recovering'> = {
  recover: { run: recover },
};

export const runningWorkers: WorkersOf<typeof PluginsShape, 'Running'> = {
  release: { each: ({ model }) => releaseKeys(model), run: release },
  keep: {
    each: ({ model }) =>
      Equal.equals(model.forced, model.stored)
        ? []
        : [JSON.stringify(model.forced)],
    run: keep,
  },
};
