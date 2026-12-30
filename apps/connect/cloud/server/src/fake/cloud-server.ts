import {
  Clock,
  Effect,
  Layer,
  Schema,
  Semaphore,
  SubscriptionRef,
} from 'effect';
import { HttpEffect } from 'effect/http';
import { fakeGuard, fakeSignIn } from '@kestack/auth-toolkit/fake';
import type { AppManifest } from '@kestack/connect-contracts/connect';
import { memoryBucket, publish, writeLatest } from '@kestack/connect-releases';
import { Fake } from '@kestack/kabuki/fake';
import { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { cloudHandler } from '../api/index.ts';
import { connectTable } from '../db/index.ts';
import { servicesLayer } from '../services/index.ts';
import { Computers } from '../services/computers/contract/index.ts';
import { Releases } from '../services/releases/contract/index.ts';
import { builtRelease } from './built-release.ts';

const FIRST_RELEASED_AT = Date.UTC(2026, 0, 5, 12);

const Computer = Schema.Struct({ email: Schema.String, name: Schema.String });

type Computer = typeof Computer.Type;

const Release = Schema.Struct({
  connect: Schema.Int,
  apps: Schema.Record(Schema.String, Schema.Int),
  releasedAt: Schema.Finite,
});

const State = Schema.Struct({
  releases: Schema.Array(Release),
  computers: Schema.Array(Computer),
});

type State = typeof State.Type;

type Newest = typeof Release.Type;

const checkedIn = ({ email, name }: Computer) =>
  Effect.gen(function* () {
    const signIn = fakeSignIn(email, `launcher-on-${name}`, 'connect');
    if (signIn === null) return;
    const userId = signIn.user.id;
    yield* (yield* Computers).launcherCheckedIn(
      { userId, signInId: signIn.session.id },
      { computerId: name, name, launcherVersion: '1.0.0', problem: null },
    );
    yield* (yield* Releases).join(userId);
  });

const publishes = <P>(
  payload: Schema.Codec<P, unknown>,
  next: (newest: Newest, asked: P) => Partial<Newest>,
) =>
  Fake.control(State, payload, (asked, state) =>
    Effect.flatMap(Clock.currentTimeMillis, (releasedAt) =>
      SubscriptionRef.update(state, (now) => {
        const newest = now.releases.at(-1);
        return newest === undefined
          ? now
          : {
              ...now,
              releases: [
                ...now.releases,
                { ...newest, ...next(newest, asked), releasedAt },
              ],
            };
      }),
    ),
  );

export const cloudServer = ({
  addresses,
  apps = [],
}: {
  readonly addresses: readonly [string, ...ReadonlyArray<string>];
  readonly apps?: ReadonlyArray<AppManifest>;
}) => {
  const [site] = addresses;

  const answering = (state: SubscriptionRef.SubscriptionRef<State>) =>
    Effect.gen(function* () {
      const clock = { now: 0 };
      const bucket = memoryBucket(() => new Date(clock.now));
      const services = servicesLayer({
        table: Memory.bind(connectTable).layer,
        bucket,
        production: null,
        site,
      });
      const built = Layer.succeedContext(yield* Layer.build(services));
      const answer = cloudHandler({
        site,
        guardFor: (callers, address) => fakeGuard({ callers, address }),
        services: built,
      });
      const done = { releases: 0, computers: 0 };
      const one = yield* Semaphore.make(1);

      const caughtUp = Effect.gen(function* () {
        const { releases, computers } = yield* SubscriptionRef.get(state);
        for (const release of releases.slice(done.releases)) {
          clock.now = release.releasedAt;
          const hash = yield* publish(bucket, builtRelease(release, apps));
          yield* writeLatest(bucket, hash);
          done.releases += 1;
        }
        for (const computer of computers.slice(done.computers)) {
          yield* checkedIn(computer);
          done.computers += 1;
        }
      }).pipe(Effect.provide(built), Effect.orDie, one.withPermit);

      return HttpEffect.fromWebHandler(async (request) => {
        await Effect.runPromise(caughtUp);
        return answer(request);
      });
    });

  return Fake.make({
    name: 'cloud',
    state: State,
    initial: {
      releases: [
        {
          connect: 1,
          apps: Object.fromEntries(apps.map(({ id }) => [id, 1])),
          releasedAt: FIRST_RELEASED_AT,
        },
      ],
      computers: [],
    },
    controls: {
      AddComputer: Fake.control(
        State,
        Computer.annotate({
          description:
            'Runs Connect on a Computer by this name, signed in as this person.',
        }),
        (computer, state) =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            computers: [...now.computers, computer],
          })),
      ),
      PublishConnect: publishes(
        Schema.Struct({}).annotate({
          description: 'Publishes Connect, built again.',
        }),
        ({ connect }) => ({ connect: connect + 1 }),
      ),
      PublishApp: publishes(
        Schema.Struct({ id: Schema.String }).annotate({
          description: 'Publishes one App, built again.',
        }),
        ({ apps }, { id }) => ({
          apps: { ...apps, [id]: (apps[id] ?? 0) + 1 },
        }),
      ),
    },
    layer: (state) =>
      Layer.effectDiscard(
        Effect.gen(function* () {
          const { serve } = yield* Net;
          const app = yield* answering(state);
          for (const address of addresses)
            yield* serve(new URL(address).hostname, app);
        }),
      ),
  });
};
