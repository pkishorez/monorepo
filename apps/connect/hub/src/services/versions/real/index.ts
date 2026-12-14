import {
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Bundle } from '@kestack/connect-cloud-contract/forward';
import {
  HUB_BUNDLE_PATH,
  HUB_PAGE,
} from '@kestack/connect-plugin-contract/shared';
import type { Local } from '@kestack/plugin-local-pages';
import { Place } from '../../place/contract/index.ts';
import {
  type Build,
  HubRefused,
  type Pace,
  type Seen,
  Versions,
} from '../contract/index.ts';
import { type Reported, reported } from './report.tsx';

export { PwaReport } from './report.tsx';

const VERSION_PATH = '/rpc/version';

const CHECK_EVERY = '1 minute';

const FIRST_CHECK_AFTER = '10 seconds';

const INSTALL_WITHIN = '2 minutes';

const LiveVersion = Schema.Struct({
  build: Schema.optionalKey(Schema.NullOr(Schema.String)),
  commit: Schema.NullOr(Schema.String),
  deployedAt: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

const live: Effect.Effect<Build | null> = Effect.tryPromise(() =>
  fetch(VERSION_PATH, { cache: 'no-store' }).then((response) =>
    response.ok ? response.json() : null,
  ),
).pipe(
  Effect.map((answer) =>
    Option.match(Schema.decodeUnknownOption(LiveVersion)(answer), {
      onNone: () => null,
      onSome: ({ build, commit, deployedAt }) => ({
        id: build ?? null,
        commit,
        at: deployedAt ?? null,
      }),
    }),
  ),
  Effect.orElseSucceed(() => null),
);

const isNewer = (running: Build, found: Build | null) =>
  found !== null &&
  found.id !== null &&
  running.id !== null &&
  found.id !== running.id;

const sameSeen = (one: Seen, other: Seen) =>
  JSON.stringify(one) === JSON.stringify(other);

const NOT_ON_PHONE = 'This Hub runs in a browser, which updates it.';

const PACE: Pace = {
  firstCheckAfter: FIRST_CHECK_AFTER,
  checkEvery: CHECK_EVERY,
  installWithin: INSTALL_WITHIN,
};

const NO_BUILD: Build = { id: null, commit: null, at: null };

const inBrowser = Versions.of({
  seen: Stream.zipLatest(
    SubscriptionRef.changes(reported).pipe(
      Stream.filter((now): now is Reported => now !== null),
    ),
    Stream.fromEffectSchedule(live, Schedule.spaced(CHECK_EVERY)),
  ).pipe(
    Stream.tap(([now, found]) =>
      Effect.sync(() => {
        if (now.update === 'Ready' && isNewer(now.running, found))
          void now.lookForNewer();
      }),
    ),
    Stream.map(([now, found]) => ({
      running: now.running,
      live: found,
      update: now.update,
    })),
    Stream.changesWith(sameSeen),
  ),
  onPhone: Effect.succeed(false),
  pace: PACE,
  running: Effect.succeed(NO_BUILD),
  live,
  install: Effect.fail(new HubRefused({ why: NOT_ON_PHONE })),
  hidden: Effect.never,
  useHub: Effect.fail(new HubRefused({ why: NOT_ON_PHONE })),
  show: () => Effect.void,
});

const decodeBundle = Schema.decodeUnknownOption(Bundle);

const bundled = (version: string, at: number | null): Build => ({
  id: version,
  commit: version,
  at: at === null ? null : new Date(at).toISOString(),
});

const bundleAt = (manifestUrl: string): Effect.Effect<Build | null> =>
  Effect.tryPromise(() =>
    fetch(manifestUrl, { cache: 'no-store' }).then((response) =>
      response.ok ? response.json() : null,
    ),
  ).pipe(
    Effect.map((answer) =>
      Option.match(decodeBundle(answer), {
        onNone: () => null,
        onSome: ({ version }) => bundled(version, null),
      }),
    ),
    Effect.orElseSucceed(() => null),
  );

const hidden = Effect.callback<void>((resume) => {
  const heard = () => {
    if (document.visibilityState !== 'hidden') return;
    document.removeEventListener('visibilitychange', heard);
    resume(Effect.void);
  };
  document.addEventListener('visibilitychange', heard);
  heard();
  return Effect.sync(() =>
    document.removeEventListener('visibilitychange', heard),
  );
});

export const onPhone = (connect: string, local: Local, pace: Pace) =>
  Effect.gen(function* () {
    const pages = yield* local.list.pipe(Effect.orElseSucceed(() => []));
    const hub = pages.find(({ name }) => name === HUB_PAGE);
    const running: Build =
      hub === undefined ? NO_BUILD : bundled(hub.version, hub.installedAt);
    const shown = yield* SubscriptionRef.make<Seen>({
      running,
      live: null,
      update: 'Ready',
    });
    const manifestUrl = `${connect}${HUB_BUNDLE_PATH}`;
    return Versions.of({
      seen: SubscriptionRef.changes(shown).pipe(Stream.changesWith(sameSeen)),
      onPhone: Effect.succeed(true),
      pace,
      running: Effect.succeed(running),
      live: bundleAt(manifestUrl),
      install: local.install({ name: HUB_PAGE, manifestUrl }).pipe(
        Effect.map(({ version, installedAt }) => bundled(version, installedAt)),
        Effect.mapError((error) => new HubRefused({ why: error.message })),
      ),
      hidden,
      useHub: local
        .useHub(HUB_PAGE)
        .pipe(
          Effect.mapError((error) => new HubRefused({ why: error.message })),
        ),
      show: (seen) =>
        Stream.runForEach(seen, (now) => SubscriptionRef.set(shown, now)),
    });
  });

export const versionsLayer = Layer.effect(
  Versions,
  Effect.gen(function* () {
    const { phone, connect } = yield* Place;
    return phone === null ? inBrowser : yield* onPhone(connect, phone, PACE);
  }),
);
