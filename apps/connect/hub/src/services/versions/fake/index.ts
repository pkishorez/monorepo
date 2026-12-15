import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import {
  type Build,
  HubRefused,
  type Seen,
  Versions,
} from '../contract/index.ts';

const COMMITS = [
  '5e0c7a91d2b34f68a1c9e0f2b3d4a5c6e7f80912',
  'c41f8b27e6a90d35b7c2e1f4a6d8b0c3e5f71a29',
  '9a3d61f0b8c2e47a5d9f1b3c6e8a0d2f4b7c9e15',
];

const HOUR = 3_600_000;

const FakeBuild = Schema.Struct({
  id: Schema.String,
  commit: Schema.String,
  at: Schema.String,
});
type FakeBuild = typeof FakeBuild.Type;

const Cloud = Schema.Literals(['answering', 'slow', 'unreachable']);

const Install = Schema.Literals(['works', 'slow', 'fails']);

const SeenBuild = Schema.Struct({
  id: Schema.NullOr(Schema.String),
  commit: Schema.NullOr(Schema.String),
  at: Schema.NullOr(Schema.String),
});

const FakeSeen = Schema.Struct({
  running: SeenBuild,
  live: Schema.NullOr(SeenBuild),
  update: Schema.Literals([
    'Unsupported',
    'Installing',
    'Ready',
    'UpdateReady',
    'Updating',
  ]),
});

const PhoneHub = Schema.Struct({
  running: Schema.String,
  live: Schema.String,
  install: Install,
  away: Schema.Boolean,
  used: Schema.NullOr(Schema.String),
  shown: Schema.NullOr(FakeSeen),
});
type PhoneHub = typeof PhoneHub.Type;

const VersionsFakeState = Schema.Struct({
  running: FakeBuild,
  live: FakeBuild,
  update: Schema.Literals(['Ready', 'UpdateReady', 'Updating']),
  cloud: Cloud,
  hub: Schema.NullOr(PhoneHub),
});
type VersionsFakeState = typeof VersionsFakeState.Type;

const first: FakeBuild = {
  id: 'app-1',
  commit: COMMITS[0]!,
  at: new Date(Date.now() - 2 * HOUR).toISOString(),
};

const deployedAfter = (build: FakeBuild): FakeBuild => ({
  id: build.id,
  commit:
    COMMITS[(COMMITS.indexOf(build.commit) + 1) % COMMITS.length] ??
    COMMITS[0]!,
  at: new Date().toISOString(),
});

const newerThan = (build: FakeBuild): FakeBuild => {
  const next = deployedAfter(build);
  return { ...next, id: `app-${next.commit}` };
};

const seenOf = ({ running, live, update, cloud }: VersionsFakeState): Seen => ({
  running,
  live: cloud === 'unreachable' ? null : live,
  update,
});

const sameSeen = (one: Seen, other: Seen) =>
  JSON.stringify(one) === JSON.stringify(other);

const FIRST_HUB = 'hub-1';

const hubBuild = (version: string): Build => ({
  id: version,
  commit: version,
  at: null,
});

const nextHub = (version: string) =>
  `hub-${Number(version.slice('hub-'.length)) + 1}`;

const onPhoneHub = (
  state: SubscriptionRef.SubscriptionRef<VersionsFakeState>,
  change: (hub: PhoneHub) => PhoneHub,
) =>
  SubscriptionRef.updateEffect(state, (now) =>
    now.hub === null
      ? Effect.fail('The Hub does not run in the phone app.')
      : Effect.succeed({ ...now, hub: change(now.hub) }),
  );

const hubWhen = (
  state: SubscriptionRef.SubscriptionRef<VersionsFakeState>,
  holds: (hub: PhoneHub) => boolean,
) =>
  Stream.runHead(
    Stream.filter(
      SubscriptionRef.changes(state),
      ({ hub }) => hub !== null && holds(hub),
    ),
  ).pipe(
    Effect.flatMap((found) =>
      found._tag === 'Some' && found.value.hub !== null
        ? Effect.succeed(found.value.hub)
        : Effect.never,
    ),
  );

export const versions = Fake.make({
  name: 'versions',
  state: VersionsFakeState,
  initial: {
    running: first,
    live: first,
    update: 'Ready',
    cloud: 'answering',
    hub: null,
  },
  controls: {
    PutOutNewerBuild: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'A deploy puts out a build of Connect newer than the one the page runs. The installed app starts downloading it.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          live: newerThan(now.live),
          update: now.update === 'UpdateReady' ? 'Ready' : now.update,
        })),
    ),
    DeployCloudAlone: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'A deploy changes only Cloud: its commit is newer, but the app it serves is the one the page already runs, so there is nothing to download.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          live: deployedAfter(now.live),
        })),
    ),
    FinishDownload: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The installed app finishes downloading the newest build, and the page reloads into it at once, asking nothing.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.update === 'Ready' && now.running.id !== now.live.id
            ? Effect.succeed({ ...now, update: 'Updating' as const })
            : Effect.fail('No newer build is being downloaded.'),
        ),
    ),
    UpdateDoesNotTake: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The downloaded build never takes over, as when its worker does not activate: the page comes back on its own build with the new one still waiting, and, having tried once, keeps running instead of reloading again.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.update === 'Updating'
            ? Effect.succeed({ ...now, update: 'UpdateReady' as const })
            : Effect.fail('The page is not reloading.'),
        ),
    ),
    FinishReload: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The page that is reloading comes back on the build that was waiting, so it runs the newest build.',
      }),
      (_, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          now.update === 'Updating'
            ? Effect.succeed({
                ...now,
                running: now.live,
                update: 'Ready' as const,
              })
            : Effect.fail('The page is not reloading.'),
        ),
    ),
    SetCloud: Fake.control(
      VersionsFakeState,
      Schema.Struct({ cloud: Cloud }).annotate({
        description:
          'Makes Cloud’s version check slow, so nothing about the builds is known until it answers, unreachable, so the page knows only its own build, or answering again.',
      }),
      ({ cloud }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, cloud })),
    ),
    RunHubOnPhone: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The Hub runs in Connect’s phone app, from a copy the phone keeps, so it downloads each newer Hub and moves into it itself.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          hub: {
            running: FIRST_HUB,
            live: FIRST_HUB,
            install: 'works' as const,
            away: false,
            used: null,
            shown: null,
          },
        })),
    ),
    ServeNewerHub: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'A deploy serves a newer Hub than the one the phone app runs.',
      }),
      (_, state) =>
        onPhoneHub(state, (hub) => ({ ...hub, live: nextHub(hub.live) })),
    ),
    SetHubInstall: Fake.control(
      VersionsFakeState,
      Schema.Struct({ install: Install }).annotate({
        description:
          'How the phone downloads a newer Hub: works at once, slow until set to works, or fails as with no network.',
      }),
      ({ install }, state) => onPhoneHub(state, (hub) => ({ ...hub, install })),
    ),
    PutAppAway: Fake.control(
      VersionsFakeState,
      Schema.Struct({}).annotate({
        description:
          'The phone app goes to the background, where the Hub may move into a newer one unseen.',
      }),
      (_, state) => onPhoneHub(state, (hub) => ({ ...hub, away: true })),
    ),
  },
  layer: (state) =>
    Layer.effect(
      Versions,
      Effect.map(FakeWorld.Playing, (playing) =>
        Versions.of({
          seen: SubscriptionRef.changes(state).pipe(
            Stream.filter(({ cloud }) => cloud !== 'slow'),
            Stream.map((now) => now.hub?.shown ?? seenOf(now)),
            Stream.changesWith(sameSeen),
          ),
          onPhone: Effect.map(
            SubscriptionRef.get(state),
            ({ hub }) => hub !== null,
          ),
          pace: {
            firstCheckAfter: 0,
            checkEvery: '1 minute',
            installWithin: playing ? '50 millis' : '1 second',
          },
          running: Effect.map(SubscriptionRef.get(state), ({ hub }) =>
            hubBuild(hub?.running ?? FIRST_HUB),
          ),
          live: Effect.map(SubscriptionRef.get(state), ({ hub, cloud }) =>
            hub === null || cloud === 'unreachable' ? null : hubBuild(hub.live),
          ),
          install: Effect.flatMap(
            hubWhen(state, ({ install }) => install !== 'slow'),
            (hub) =>
              hub.install === 'fails'
                ? Effect.fail(
                    new HubRefused({
                      why: 'Couldn’t download the Hub: the phone is offline.',
                    }),
                  )
                : Effect.succeed(hubBuild(hub.live)),
          ),
          hidden: Effect.asVoid(hubWhen(state, ({ away }) => away)),
          useHub: Effect.asVoid(
            onPhoneHub(state, (hub) => ({ ...hub, used: hub.live })).pipe(
              Effect.orDie,
            ),
          ),
          show: (seen) =>
            Stream.runForEach(seen, (shown) =>
              SubscriptionRef.update(state, (now) =>
                now.hub === null ? now : { ...now, hub: { ...now.hub, shown } },
              ),
            ),
        }),
      ),
    ),
});
