import {
  Effect,
  Layer,
  Option,
  Predicate,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import { cloudServer } from '@kestack/connect-cloud-server/fake';
import {
  CloudUiForConnectUiAnswers,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { FakeWorld } from '@kestack/kabuki/fake';
import { net } from '@kestack/rpc-toolkit/rpc/fake';
import { CloudUi, CloudUiFailed } from '../contract/index.ts';
import { cloudUi } from '../fake/index.ts';
import { cloudUiLayer } from '../real/index.ts';

const CLOUD = 'http://cloud.test';

const ada = { email: 'ada@kestack.test', name: 'Ada' };

interface Subject {
  readonly layer: Layer.Layer<CloudUi>;
  readonly computerSignsIn: Effect.Effect<unknown, string>;
  readonly cloudGoesAway: Effect.Effect<unknown, string>;
  readonly isReady: Effect.Effect<boolean>;
}

const keepsTheContract = ({
  layer,
  computerSignsIn,
  cloudGoesAway,
  isReady,
}: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, CloudUi>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  const accountsNow = Effect.flatMap(CloudUi, ({ accounts }) =>
    Effect.flatMap(Stream.runHead(accounts.watch), Effect.fromOption),
  );

  it('says which Connect a person with a Computer is on', () =>
    run(
      Effect.gen(function* () {
        const { release } = yield* CloudUi;
        yield* computerSignsIn;
        expect((yield* release.get).serverSha256).toMatch(/^[0-9a-f]{64}$/);
      }),
    ));

  it('fails with CloudUiFailed while Cloud can’t be reached', () =>
    run(
      Effect.gen(function* () {
        const { release, cloud } = yield* CloudUi;
        yield* cloudGoesAway;
        expect(yield* Effect.flip(release.get)).toBeInstanceOf(CloudUiFailed);
        expect(yield* Effect.flip(cloud.ask(''))).toBeInstanceOf(CloudUiFailed);
      }),
    ));

  it('says that Connect is ready, once it is', () =>
    run(
      Effect.gen(function* () {
        const { ready } = yield* CloudUi;
        expect(yield* isReady).toBe(false);
        yield* ready;
        expect(yield* isReady).toBe(true);
      }),
    ));

  it('says at once who is signed in, and then who it is switching to', () =>
    run(
      Effect.gen(function* () {
        const { accounts } = yield* CloudUi;
        const { account, switchingTo } = yield* accountsNow;
        expect(account.email).toBe(ada.email);
        expect(switchingTo).toBeNull();
        yield* accounts.switchTo(account.id);
        expect((yield* accountsNow).switchingTo).toBe(account.id);
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([
    net,
    cloudServer({ addresses: [CLOUD] }),
    cloudUi({ cloud: CLOUD, email: ada.email }),
  ]);
  keepsTheContract({
    layer: world.layer,
    computerSignsIn: world.control('cloud', 'AddComputer', {
      email: ada.email,
      name: 'Ada-MacBook',
    }),
    cloudGoesAway: world.control('net', 'Cut', { host: 'cloud.test' }),
    isReady: Effect.map(Stream.runHead(world.fakes), (fakes) =>
      Option.getOrThrow(fakes).some(
        ({ name, value }) =>
          name === 'cloudUi' &&
          Predicate.hasProperty(value, 'isReady') &&
          value.isReady === true,
      ),
    ),
  });
});

const AT_FIRST: Page = { isAway: false, isReady: false, switchingTo: null };

interface Page {
  readonly isAway: boolean;
  readonly isReady: boolean;
  readonly switchingTo: string | null;
}

describe('real', () => {
  const account = { id: 'ada', ...ada, image: null };
  const page = Effect.runSync(SubscriptionRef.make(AT_FIRST));
  const change = (to: Partial<Page>) =>
    SubscriptionRef.update(page, (now) => ({ ...now, ...to }));
  const reached = <A>(answer: A) =>
    Effect.flatMap(SubscriptionRef.get(page), ({ isAway }) =>
      isAway
        ? Effect.fail(new Refused({ why: 'Cloud can’t be reached' }))
        : Effect.succeed(answer),
    );
  const answers = CloudUiForConnectUiAnswers.toLayer({
    About: () =>
      Effect.succeed({ name: 'Cloud UI', description: '', ...PROVIDED }),
    'Release.Get': () => reached({ serverSha256: 'a'.repeat(64) }),
    'Release.Check': () => Effect.void,
    'Screen.Ready': () => change({ isReady: true }),
    'Cloud.Ask': ({ body }) => reached({ body }),
    'Accounts.Watch': () =>
      Stream.map(SubscriptionRef.changes(page), ({ switchingTo }) => ({
        account,
        accounts: [account],
        switchingTo,
        problem: null,
      })),
    'Accounts.Add': () => Effect.void,
    'Accounts.SwitchTo': ({ id }) => change({ switchingTo: id }),
    'Accounts.SignOut': () => Effect.void,
    'Accounts.SignOutAll': () => Effect.void,
  });
  const channel = Effect.acquireRelease(
    Effect.sync(() => new MessageChannel()),
    ({ port1, port2 }) =>
      Effect.sync(() => {
        port1.close();
        port2.close();
      }),
  );
  keepsTheContract({
    layer: Layer.unwrap(
      Effect.gen(function* () {
        yield* SubscriptionRef.set(page, AT_FIRST);
        const { port1, port2 } = yield* channel;
        yield* Layer.build(server(CloudUiForConnectUiAnswers, answers, port1));
        return cloudUiLayer(port2);
      }),
    ),
    computerSignsIn: Effect.void,
    cloudGoesAway: change({ isAway: true }),
    isReady: Effect.map(SubscriptionRef.get(page), ({ isReady }) => isReady),
  });
});
