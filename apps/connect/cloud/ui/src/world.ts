import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { HttpEffect } from 'effect/http';
import { fakeGuard, fakeSignIn, signIn } from '@kestack/auth-toolkit/fake';
import {
  cloudHandler,
  connectTable,
  memoryBucket,
  publish,
  Releases,
  servicesLayer,
  writeLatest,
} from '@kestack/connect-cloud-server';
import type { Bucket } from '@kestack/connect-cloud-server';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { downloads } from '@kestack/plugin-downloads/fake';
import { Net, net } from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-cloud-ui/scenes/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { keptConnectUiCodeLayer } from './services/connect-ui-code/real/index.ts';
import { standInConnectUiPageLayer } from './services/connect-ui-page/in-page/index.tsx';
import { page } from './services/page/fake/index.ts';

const CLOUD = 'http://cloud.test';

class PublishedReleases extends Context.Service<PublishedReleases, Bucket>()(
  'World/PublishedReleases',
) {}

const Published = Schema.Struct({ connect: Schema.Array(Schema.String) });

const bucketWith = ({ connect }: typeof Published.Type) =>
  Effect.gen(function* () {
    const bucket = memoryBucket();
    for (const name of connect)
      yield* writeLatest(
        bucket,
        yield* publish(bucket, {
          connect: {
            number: 1,
            launcher: 1,
            server: `The ${name} Connect, on a Computer`,
            ui: `The ${name} Connect, in the page`,
          },
          apps: [],
        }),
      );
    return bucket;
  });

const published = Fake.make({
  name: 'published',
  state: Published,
  initial: { connect: ['first'] },
  controls: {
    PublishConnect: Fake.control(
      Published,
      Schema.Struct({
        name: Schema.String.annotate({ examples: ['second'] }),
      }).annotate({ description: 'Publishes another Connect, by this name.' }),
      ({ name }, state) =>
        SubscriptionRef.update(state, ({ connect }) => ({
          connect: [...connect, name],
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(PublishedReleases)({
      get: (key) =>
        Effect.runPromise(
          Effect.flatMap(SubscriptionRef.get(state), bucketWith),
        ).then((bucket) => bucket.get(key)),
    }),
});

const DoneElsewhere = Schema.Array(
  Schema.Struct({
    what: Schema.Literals(['join', 'update']),
    email: Schema.String,
  }),
);

class Elsewhere extends Context.Service<
  Elsewhere,
  { readonly take: Effect.Effect<typeof DoneElsewhere.Type> }
>()('World/Elsewhere') {}

const does = (
  what: (typeof DoneElsewhere.Type)[number]['what'],
  description: string,
) =>
  Fake.control(
    DoneElsewhere,
    Schema.Struct({
      email: Schema.String.annotate({ examples: ['ada@kestack.test'] }),
    }).annotate({ description }),
    ({ email }, state) =>
      SubscriptionRef.update(state, (done) => [...done, { what, email }]),
  );

const elsewhere = Fake.make({
  name: 'elsewhere',
  state: DoneElsewhere,
  initial: [],
  controls: {
    ConnectComputer: does(
      'join',
      'Runs Connect on a Computer, signed in as this account.',
    ),
    Update: does('update', 'Presses Update on another device of this account.'),
  },
  layer: (state) =>
    Layer.succeed(Elsewhere)({
      take: SubscriptionRef.modify(state, (done) => [done, []]),
    }),
});

export const world = FakeWorld.make(
  [net, signIn(), published, elsewhere, downloads, page],
  { scenes },
);

const fakeCloudLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { serve } = yield* Net;
    const bucket = yield* PublishedReleases;
    const { take } = yield* Elsewhere;
    const services = yield* Layer.build(
      servicesLayer({
        table: Memory.bind(connectTable).layer,
        bucket,
        production: null,
        site: CLOUD,
      }),
    );
    const releases = Context.get(services, Releases);
    const catchUp = Effect.flatMap(take, (done) =>
      Effect.forEach(
        done,
        ({ what, email }) => {
          const user = fakeSignIn(email, email)?.user.id;
          return user === undefined ? Effect.void : releases[what](user);
        },
        { discard: true },
      ),
    );
    yield* serve(
      new URL(CLOUD).hostname,
      Effect.andThen(
        catchUp,
        HttpEffect.fromWebHandler(
          cloudHandler(fakeGuard.rpc(), Layer.succeedContext(services)),
        ),
      ),
    );
  }),
);

export const worldLayer = Layer.mergeAll(
  cloudLayer(CLOUD),
  keptConnectUiCodeLayer,
  standInConnectUiPageLayer,
  fakeCloudLayer,
).pipe(Layer.provideMerge(world.layer));
