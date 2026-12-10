import { Duration, Effect, Equal, Schedule, Stream } from 'effect';
import type { InstanceOf, SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  NoSuchPlugin,
  type OfPlugin,
} from '../../../../server/rpc/computer/contract/index.js';
import { sameSecret, UnknownToken } from '@kestack/connect-protocol/heartbeat';
import { Computer } from '../../../../services/computer/contract/index.js';
import { Plugins } from '../../../../services/plugins/contract/index.js';
import { Versions } from '../../../../services/versions/contract/index.js';
import {
  directoryOf,
  homeOf,
  keptHashesOf,
  listedOf,
  pluginKeys,
  type PluginsShape,
  seenOf,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];
type PluginsSelf = SelfOf<typeof PluginsShape>;

const officialChanged = (data: Data) => {
  const next = listedOf(data.props.official);
  return (
    !Equal.equals(data.model.plugins, next.plugins) ||
    !Equal.equals(data.model.refused, next.refused)
  );
};

const official = (self: PluginsSelf) =>
  Effect.flatMap(self.get, ({ props }) =>
    self.send({ _tag: 'PluginsChanged', plugins: [...props.official] }),
  );

const ownerOf = (model: Model, token: string): string | null => {
  for (const key of pluginKeys(model)) {
    const held = model.places[key]?.token;
    if (held !== undefined && sameSecret(token, held)) return key;
  }
  return null;
};

const refusal = (self: PluginsSelf, id: string) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.logWarning(`Plugin ${id} is not run: ${model.refused[id]}`),
  );

const HOST_AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const moveDefaults = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const { model } = yield* self.get;
    const { moved, left } = yield* plugins.moveDefaults(model.home).pipe(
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
    const plugins = yield* Plugins;
    const known = (token: string) =>
      Effect.flatMap(self.get, ({ model }) => {
        const key = ownerOf(model, token);
        return key === null
          ? Effect.fail(new UnknownToken())
          : Effect.succeed(key);
      });
    const directories = Stream.concat(
      Stream.fromEffect(self.get),
      self.changes,
    ).pipe(
      Stream.map((data) => directoryOf(seenOf(data), data.model.computerId)),
      Stream.changes,
    );
    const port = yield* plugins
      .host({
        setStatus: (token, status) =>
          Effect.flatMap(known(token), (key) =>
            self.send({ _tag: 'StatusSet', key, status }),
          ),
        directory: (token) =>
          Stream.unwrap(Effect.as(known(token), directories)),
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
        Object.hasOwn(now.plugins, plugin)
          ? Effect.succeed(now)
          : Effect.fail(new NoSuchPlugin({ plugin })),
      );
    const answering = yield* Effect.result(
      api.answer(socket, {
        reportNow: Effect.asVoid(self.send({ _tag: 'ReportRequested' })),
        statuses: Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
          Stream.map(({ model: now }) => now.statuses),
          Stream.changes,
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

const PRUNE_EVERY = Duration.hours(1);

const prune = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const versions = yield* Versions;
    const { model } = yield* self.get;
    const removed = yield* versions.prune(keptHashesOf(model));
    if (removed.length > 0)
      yield* Effect.log(
        `Deleted unused cached Versions: ${removed.join(', ')}`,
      );
  }).pipe(Effect.delay(PRUNE_EVERY), Effect.forever);

export const workers: WorkersOf<typeof PluginsShape> = {
  official: {
    each: (data) =>
      officialChanged(data) ? [JSON.stringify(data.props.official)] : [],
    run: official,
  },
  refusal: {
    each: ({ model }) => Object.keys(model.refused),
    run: refusal,
  },
  host: { run: host },
  computer: { run: computer },
  prune: { run: prune },
};
