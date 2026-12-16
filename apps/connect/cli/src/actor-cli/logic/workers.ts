import { Clock, Duration, Effect, Equal, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import type { Report } from '@kestack/connect-cloud-contract/heartbeat';
import { Control } from '../../services/control/contract/index.js';
import { Heartbeat } from '../../services/heartbeat/contract/index.js';
import { SignIn, SignInFailed } from '../../services/sign-in/contract/index.js';
import { Store } from '../../services/store/contract/index.js';
import { backoffAfter, type CliShape } from './shared/index.js';

type CliSelf = SelfOf<typeof CliShape>;
type SigningInSelf = SelfOf<typeof CliShape, 'SigningIn'>;
type SignedInSelf = SelfOf<typeof CliShape, 'SignedIn'>;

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
          ? 'Cloud says the Sign-in is gone: the Tunnel and every Plugin are stopped until you sign in again.'
          : `Cloud refused the Sign-in again: signing in again in ${Duration.format(Duration.millis(wait))}.`,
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
    if (model.address === null) return null;
    const heartbeat = yield* Heartbeat;
    const sent = {
      id: state.who.connection.id,
      name: state.who.connection.name,
      version: model.connection.version,
      url: model.address.url,
      key: model.address.key,
      kind: model.connection.kind,
      plugins: model.plugins,
    };
    const answer = yield* heartbeat.report(sent);
    switch (answer._tag) {
      case 'Answered':
        yield* self.send({
          _tag: 'PluginsListed',
          plugins: [...answer.plugins],
        });
        return sent;
      case 'Unsent':
        yield* Effect.logWarning(`Heartbeat not sent: ${answer.problem}`);
        return null;
      case 'SignedOut':
        yield* self.send({ _tag: 'SignedOut' });
        return null;
      case 'Removed':
        yield* self.send({ _tag: 'ConnectionRemoved' });
        return null;
      case 'Outdated':
        yield* self.send({ _tag: 'CliOutdated', line: answer.line });
        return null;
    }
  });

const LEAVES_WITHIN = Duration.seconds(2);

const leave = (last: Report) =>
  Effect.flatMap(Heartbeat, (heartbeat) =>
    heartbeat.report({ ...last, url: null }),
  ).pipe(Effect.timeout(LEAVES_WITHIN), Effect.ignore);

const CHECK_AT_MOST = 15_000;

const heartbeat = (self: SignedInSelf) =>
  Effect.flatMap(self.get, ({ model }) => {
    const every = model.settings.heartbeatEvery;
    const check = Math.min(every, CHECK_AT_MOST);
    let sentAt = -Infinity;
    let last: Report | null = null;
    const due = Stream.tick(Duration.millis(check)).pipe(
      Stream.mapEffect(() => Clock.currentTimeMillis),
      Stream.filter((now) => now - sentAt >= every - check / 2),
    );
    const moved = Stream.unwrap(
      Effect.map(self.changes, Stream.fromQueue),
    ).pipe(
      Stream.map(({ model: now }) => now.address),
      Stream.filter((address) => address !== null),
      Stream.changesWith((a, b) => a.url === b.url && a.key === b.key),
    );
    const asked = Stream.unwrap(
      Effect.map(self.changes, Stream.fromQueue),
    ).pipe(
      Stream.map(({ model: now }) => now.reportsAsked),
      Stream.filter((count) => count !== model.reportsAsked),
      Stream.changes,
    );
    const changed = Stream.unwrap(
      Effect.map(self.changes, Stream.fromQueue),
    ).pipe(
      Stream.map(({ model: now }) => now.plugins),
      Stream.filter((now) => !Equal.equals(now, model.plugins)),
      Stream.changesWith(Equal.equals),
    );
    return Stream.mergeAll([due, moved, asked, changed], {
      concurrency: 'unbounded',
    }).pipe(
      Stream.buffer({ capacity: 1, strategy: 'sliding' }),
      Stream.runForEach(() =>
        Effect.gen(function* () {
          const at = yield* Clock.currentTimeMillis;
          last = yield* report(self);
          if (last !== null) sentAt = at;
        }),
      ),
      Effect.ensuring(
        Effect.suspend(() => (last === null ? Effect.void : leave(last))),
      ),
    );
  });

const ANSWERED_WITHIN = Duration.millis(500);

const restart = (self: SignedInSelf) =>
  Effect.sleep(ANSWERED_WITHIN).pipe(
    Effect.andThen(self.send({ _tag: 'RestartDue' })),
  );

const control = (self: CliSelf) =>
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

export const workers: WorkersOf<typeof CliShape> = {
  control: { run: control },
};

export const signingInWorkers: WorkersOf<typeof CliShape, 'SigningIn'> = {
  signIn: { run: signIn },
};

export const signedInWorkers: WorkersOf<typeof CliShape, 'SignedIn'> = {
  heartbeat: { run: heartbeat },
  restart: {
    each: ({ model }) => (model.updateAskedAt === null ? [] : ['restart']),
    run: restart,
  },
};
