import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { type Seen, Versions } from '../contract/index.ts';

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

const VersionsFakeState = Schema.Struct({
  running: FakeBuild,
  live: FakeBuild,
  update: Schema.Literals(['Ready', 'UpdateReady', 'Updating']),
  cloud: Cloud,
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

export const versions = Fake.make({
  name: 'versions',
  state: VersionsFakeState,
  initial: { running: first, live: first, update: 'Ready', cloud: 'answering' },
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
  },
  layer: (state) =>
    Layer.succeed(
      Versions,
      Versions.of({
        seen: SubscriptionRef.changes(state).pipe(
          Stream.filter(({ cloud }) => cloud !== 'slow'),
          Stream.map(seenOf),
          Stream.changesWith(sameSeen),
        ),
      }),
    ),
});
