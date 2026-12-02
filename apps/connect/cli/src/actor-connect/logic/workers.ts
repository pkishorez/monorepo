import { join } from 'node:path';
import { Cause, Duration, Effect, Equal, Schedule, Stream } from 'effect';
import type { InstanceOf, SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  NoSuchCustom,
  NoSuchInstance,
  type OfInstance,
} from '../../server/rpc/computer/contract/index.js';
import {
  type Instance,
  ONLINE_WITHIN,
} from '../../server/rpc/heartbeat/contract/index.js';
import { sameSecret } from '../../http/plugin/contract/index.js';
import { UnknownToken } from '../../server/rpc/host/contract/index.js';
import { Cloud } from '../../services/cloud/contract/index.js';
import { Computer } from '../../services/computer/contract/index.js';
import { Control } from '../../services/control/contract/index.js';
import { Plugins } from '../../services/plugins/contract/index.js';
import { SignIn, SignInFailed } from '../../services/sign-in/contract/index.js';
import { Store } from '../../services/store/contract/index.js';
import {
  backoffAfter,
  type ConnectShape,
  customPageOf,
  customsOf,
  directoryOf,
  homeOf,
  idOf,
  instanceKeys,
  listedOf,
  reportedOf,
  withCustoms,
} from './shared/index.js';

type Model = InstanceOf<typeof ConnectShape>['model'];

const instancesChanged = (
  model: Pick<Model, 'instances' | 'refused' | 'customs'>,
  answered: ReadonlyArray<Instance>,
) => {
  const next = listedOf(withCustoms(answered, model.customs));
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
      statuses: reportedOf(model.statuses),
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
    const plugins = yield* Plugins;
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
        customs: Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
          Stream.map(({ model: now }) => customsOf(now)),
          Stream.changesWith((a, b) => Equal.equals(a, b)),
        ),
        customPage: (plugin) =>
          Effect.gen(function* () {
            const { model: now } = yield* self.get;
            const file = customPageOf(now, plugin);
            const html = file === null ? null : yield* plugins.page(file);
            return html === null
              ? yield* new NoSuchCustom({ plugin })
              : { html };
          }),
      }),
    );
    if (answering._tag === 'Failure')
      return yield* Effect.logWarning(answering.failure.message);
    yield* Effect.log(`The Computer API answers on ${socket}`);
    return yield* Effect.never;
  }).pipe(Effect.scoped);

const CUSTOMS_EVERY = Duration.seconds(3);

const customs = (self: SignedInSelf) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const { model } = yield* self.get;
    const folder = join(model.settings.home, 'custom');
    yield* Effect.log(`Custom Plugins are read from ${folder}`);
    const look = Effect.gen(function* () {
      const found = yield* plugins.customs(folder);
      const { model: now } = yield* self.get;
      if (!Equal.equals(now.customs, found))
        yield* self.send({ _tag: 'CustomsFound', customs: [...found] });
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning(
          `Could not read the Custom Plugins: ${Cause.pretty(cause)}`,
        ),
      ),
    );
    return yield* Effect.repeat(look, Schedule.spaced(CUSTOMS_EVERY));
  });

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
  customs: { run: customs },
};
