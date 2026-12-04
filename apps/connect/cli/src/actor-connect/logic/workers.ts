import { Duration, Effect, Equal, Schedule, Stream } from 'effect';
import type { InstanceOf, SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  NoSuchInstance,
  type OfInstance,
  PluginNotAdded,
  PluginNotRemoved,
} from '../../server/rpc/computer/contract/index.js';
import {
  type Instance,
  ONLINE_WITHIN,
} from '../../server/rpc/heartbeat/contract/index.js';
import { sameSecret, UnknownToken } from '@kestack/connect-plugin/host';
import { Cloud } from '../../services/cloud/contract/index.js';
import { Computer } from '../../services/computer/contract/index.js';
import { Control } from '../../services/control/contract/index.js';
import { Plugins } from '../../services/plugins/contract/index.js';
import { Registry } from '../../services/registry/contract/index.js';
import { SignIn, SignInFailed } from '../../services/sign-in/contract/index.js';
import { Store } from '../../services/store/contract/index.js';
import {
  backoffAfter,
  type ConnectShape,
  directoryOf,
  homeOf,
  idOf,
  instanceKeys,
  keptHashesOf,
  listedOf,
  officialNamesOf,
  officialOf,
  reportedOf,
  withLocals,
} from './shared/index.js';

type Model = InstanceOf<typeof ConnectShape>['model'];

const instancesChanged = (model: Model, answered: ReadonlyArray<Instance>) => {
  const next = listedOf(withLocals(model, answered, model.locals));
  return (
    !Equal.equals(model.instances, next.instances) ||
    !Equal.equals(model.refused, next.refused)
  );
};

const ownerOf = (model: Model, token: string): string | null => {
  for (const key of instanceKeys(model)) {
    const held = model.places[key]?.token;
    if (held !== undefined && sameSecret(token, held)) return key;
  }
  return null;
};

type ConnectSelf = SelfOf<typeof ConnectShape>;
type SigningInSelf = SelfOf<typeof ConnectShape, 'SigningIn'>;
type SignedInSelf = SelfOf<typeof ConnectShape, 'SignedIn'>;

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const signIn = (self: SigningInSelf) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    const accounts = yield* SignIn;
    const store = yield* Store;
    const wait = backoffAfter(
      model.signIn.refusals,
      model.settings.firstRetryAfter,
    );
    if (state.who !== null)
      yield* Effect.logWarning(
        wait === 0
          ? 'Connect Cloud says the Sign-in is gone: the Tunnel and every Plugin are stopped until you sign in again.'
          : `Connect Cloud refused the Sign-in again: signing in again in ${Duration.format(Duration.millis(wait))}.`,
      );
    yield* Effect.sleep(Duration.millis(wait));
    const user =
      state.who === null
        ? ((yield* accounts.saved) ?? (yield* accounts.signIn))
        : yield* accounts.signInAgain;
    if (state.who !== null && user.id !== state.who.user.id)
      return yield* new SignInFailed({
        message: `Signed in as ${user.email}, but this Connection is ${state.who.user.email}'s. Serve another name.`,
      });
    const connection = yield* store.claim({
      owner: user,
      cloud: model.connection.cloud,
      name: model.connection.computerName,
      startedAt: Date.now(),
    });
    yield* Effect.log(`Connection ${connection.name} (${connection.id})`);
    yield* Effect.log(
      `Signed in as ${user.email} to ${model.connection.cloud}`,
    );
    yield* self.send({
      _tag: 'SignedIn',
      who: { user: { id: user.id, email: user.email }, connection },
    });
  }).pipe(
    Effect.catch((cause) =>
      self.send({ _tag: 'SignInFailed', reason: messageOf(cause) }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'SignInFailed', reason: messageOf(defect) }),
    ),
  );

const report = (self: SignedInSelf) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (model.address === null) return;
    const cloud = yield* Cloud;
    const answer = yield* cloud.report({
      id: state.who.connection.id,
      name: state.who.connection.name,
      version: model.connection.version,
      url: model.address.url,
      key: model.address.key,
      statuses: reportedOf(model),
    });
    switch (answer._tag) {
      case 'Answered': {
        const now = yield* self.get;
        if (instancesChanged(now.model, answer.instances))
          yield* self.send({
            _tag: 'InstancesChanged',
            instances: [...answer.instances],
          });
        return yield* self.send({
          _tag: 'CloudAnswered',
          computers: [...answer.computers],
        });
      }
      case 'Unsent':
        return yield* Effect.logWarning(
          `Heartbeat not sent: ${answer.problem}`,
        );
      case 'SignedOut':
        return yield* self.send({ _tag: 'SignedOut' });
      case 'Removed':
        return yield* self.send({ _tag: 'ConnectionRemoved' });
      case 'Outdated':
        return yield* self.send({ _tag: 'CliOutdated', line: answer.line });
    }
  });

const heartbeat = (self: SignedInSelf) =>
  Effect.flatMap(self.get, ({ model }) => {
    const ticks = self.changes.pipe(
      Stream.map(({ model: now }) => now.address),
      Stream.filter((address) => address !== null),
      Stream.changesWith((a, b) => a.url === b.url && a.key === b.key),
      Stream.switchMap(() =>
        Stream.tick(Duration.millis(model.settings.heartbeatEvery)),
      ),
    );
    const asked = self.changes.pipe(
      Stream.map(({ model: now }) => now.reportsAsked),
      Stream.filter((count) => count !== model.reportsAsked),
      Stream.changes,
    );
    const moved = self.changes.pipe(
      Stream.map(({ model: now }) => now.statuses),
      Stream.filter((now) => !Equal.equals(now, model.statuses)),
      Stream.changes,
    );
    return ticks.pipe(
      Stream.merge(asked),
      Stream.merge(moved),
      Stream.buffer({ capacity: 1, strategy: 'sliding' }),
      Stream.runForEach(() => report(self)),
    );
  });

const aging = (self: SignedInSelf) =>
  Effect.sleep(Duration.millis(ONLINE_WITHIN)).pipe(
    Effect.andThen(self.send({ _tag: 'AnswerAged' })),
  );

const refusal = (self: SignedInSelf, id: string) =>
  Effect.flatMap(self.get, ({ model }) =>
    Effect.logWarning(`Instance ${id} is not run: ${model.refused[id]}`),
  );

const HOST_AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const host = (self: SignedInSelf) =>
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
      Stream.map(({ model, state }) =>
        directoryOf(model, state.who.connection.id),
      ),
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

const computer = (self: SignedInSelf) =>
  Effect.gen(function* () {
    const api = yield* Computer;
    const registry = yield* Registry;
    const { model } = yield* self.get;
    const socket = model.settings.computerSocket;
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

const locals = (self: SignedInSelf) =>
  Effect.flatMap(Registry, (registry) =>
    Stream.runForEach(registry.locals, (listed) =>
      self.send({ _tag: 'LocalsListed', locals: [...listed] }),
    ),
  );

const NAMES = ',';

const reservedKeys = ({ model }: { readonly model: Model }) => [
  officialNamesOf(model, officialOf(model)).join(NAMES),
];

const reserve = (_: SignedInSelf, key: string) =>
  Effect.flatMap(Registry, (registry) =>
    registry.reserve(key === '' ? [] : key.split(NAMES)),
  );

const PRUNE_EVERY = Duration.hours(1);

const prune = (self: SignedInSelf) =>
  Effect.gen(function* () {
    const registry = yield* Registry;
    const { model } = yield* self.get;
    const removed = yield* registry.prune(keptHashesOf(model));
    if (removed.length > 0)
      yield* Effect.log(
        `Deleted unused cached Packages: ${removed.join(', ')}`,
      );
  }).pipe(Effect.delay(PRUNE_EVERY), Effect.forever);

const control = (self: ConnectSelf) =>
  Effect.gen(function* () {
    const held = yield* Control;
    yield* held.answer({
      status: Effect.map(self.get, ({ model, state }) => ({
        name: model.connection.name,
        id: state._tag === 'SignedIn' ? state.who.connection.id : '',
        url: model.address?.url ?? null,
      })),
      stop: Effect.asVoid(self.send({ _tag: 'StopRequested' })),
    });
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof ConnectShape> = {
  control: { run: control },
};

export const signingInWorkers: WorkersOf<typeof ConnectShape, 'SigningIn'> = {
  signIn: { run: signIn },
};

export const signedInWorkers: WorkersOf<typeof ConnectShape, 'SignedIn'> = {
  heartbeat: { run: heartbeat },
  aging: {
    each: ({ model }) =>
      model.answeredAt === null ? [] : [String(model.answeredAt)],
    run: aging,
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
