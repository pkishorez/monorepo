import { Duration, Effect, Equal, Schedule, Stream } from 'effect';
import type { InstanceOf, SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  NoSuchInstance,
  type OfInstance,
  PluginNotAdded,
  PluginNotRemoved,
} from '../../../../server/rpc/computer/contract/index.js';
import { sameSecret, UnknownToken } from '@kestack/connect-plugin/host';
import { Computer } from '../../../../services/computer/contract/index.js';
import { Plugins } from '../../../../services/plugins/contract/index.js';
import { Registry } from '../../../../services/registry/contract/index.js';
import {
  directoryOf,
  homeOf,
  idOf,
  instanceKeys,
  keptHashesOf,
  listedOf,
  officialNamesOf,
  officialOf,
  type PluginsShape,
  seenOf,
  withLocals,
} from './shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];
type PluginsSelf = SelfOf<typeof PluginsShape>;

const officialChanged = (data: Data) => {
  const next = listedOf(
    withLocals(seenOf(data), data.props.official, data.model.locals),
  );
  return (
    !Equal.equals(data.model.instances, next.instances) ||
    !Equal.equals(data.model.refused, next.refused)
  );
};

const official = (self: PluginsSelf) =>
  Effect.flatMap(self.get, ({ props }) =>
    self.send({ _tag: 'InstancesChanged', instances: [...props.official] }),
  );

const ownerOf = (model: Model, token: string): string | null => {
  for (const key of instanceKeys(model)) {
    const held = model.places[key]?.token;
    if (held !== undefined && sameSecret(token, held)) return key;
  }
  return null;
};

const refusal = (self: PluginsSelf, id: string) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.logWarning(`Instance ${id} is not run: ${model.refused[id]}`),
  );

const HOST_AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const host = (self: PluginsSelf) =>
  Effect.gen(function* () {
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
    const registry = yield* Registry;
    const { model } = yield* self.get;
    const socket = model.computerSocket;
    const known = ({ plugin, name }: OfInstance) =>
      Effect.flatMap(self.get, ({ model: now }) =>
        Object.hasOwn(now.instances, idOf(plugin, name))
          ? Effect.succeed(now)
          : Effect.fail(new NoSuchInstance({ plugin, name })),
      );
    const answering = yield* Effect.result(
      api.answer(socket, {
        reportNow: Effect.asVoid(self.send({ _tag: 'ReportRequested' })),
        statuses: Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
          Stream.map(({ model: now }) => now.statuses),
          Stream.changes,
        ),
        logFile: (instance) =>
          Effect.map(
            known(instance),
            (now) => homeOf(now, instance.plugin, instance.name).log,
          ),
        restart: (instance) =>
          Effect.andThen(
            known(instance),
            Effect.asVoid(self.send({ _tag: 'RestartRequested', ...instance })),
          ),
        addPlugin: (source) =>
          registry
            .add(source)
            .pipe(Effect.mapError(({ why }) => new PluginNotAdded({ why }))),
        removePlugin: (name) =>
          registry.remove(name).pipe(
            Effect.mapError(({ why }) => new PluginNotRemoved({ name, why })),
            Effect.flatMap((removed) =>
              removed
                ? Effect.void
                : Effect.fail(
                    new PluginNotRemoved({
                      name,
                      why: `This Computer has no local Plugin ${name}`,
                    }),
                  ),
            ),
          ),
        registry: { list: registry.locals, file: registry.file },
      }),
    );
    if (answering._tag === 'Failure')
      return yield* Effect.logWarning(answering.failure.message);
    yield* Effect.log(`The Computer API answers on ${socket}`);
    return yield* Effect.never;
  }).pipe(Effect.scoped);

const locals = (self: PluginsSelf) =>
  Effect.flatMap(Registry, (registry) =>
    Stream.runForEach(registry.locals, (listed) =>
      self.send({ _tag: 'LocalsListed', locals: [...listed] }),
    ),
  );

const NAMES = ',';

const reservedKeys = (data: Data) => [
  officialNamesOf(seenOf(data), officialOf(data.model)).join(NAMES),
];

const reserve = (_: PluginsSelf, key: string) =>
  Effect.flatMap(Registry, (registry) =>
    registry.reserve(key === '' ? [] : key.split(NAMES)),
  );

const PRUNE_EVERY = Duration.hours(1);

const prune = (self: PluginsSelf) =>
  Effect.gen(function* () {
    const registry = yield* Registry;
    const { model } = yield* self.get;
    const removed = yield* registry.prune(keptHashesOf(model));
    if (removed.length > 0)
      yield* Effect.log(
        `Deleted unused cached Packages: ${removed.join(', ')}`,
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
  locals: { run: locals },
  reserve: { each: reservedKeys, run: reserve },
  prune: { run: prune },
};
