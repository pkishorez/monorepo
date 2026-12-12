import {
  type Duration,
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Bundle } from '@kestack/connect-protocol/forward';
import { HUB_BUNDLE_PATH, HUB_PAGE } from '@kestack/connect-protocol/frame';
import type { Local } from '@kestack/plugin-local-pages';
import { Place } from '../../place/contract/index.ts';
import { type Build, type Seen, Versions } from '../contract/index.ts';
import { type Reported, reported } from './report.tsx';

export { PwaReport } from './report.tsx';

const VERSION_PATH = '/rpc/version';

const CHECK_EVERY = '1 minute';

const FIRST_CHECK_AFTER = '10 seconds';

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

export const onPhone = (
  connect: string,
  local: Local,
  firstCheckAfter: Duration.Input = 0,
) =>
  Effect.gen(function* () {
    const pages = yield* local.list.pipe(Effect.orElseSucceed(() => []));
    const hub = pages.find(({ name }) => name === HUB_PAGE);
    const running: Build =
      hub === undefined
        ? { id: null, commit: null, at: null }
        : bundled(hub.version, hub.installedAt);
    const seen = yield* SubscriptionRef.make<Seen>({
      running,
      live: null,
      update: 'Ready',
    });
    const manifestUrl = `${connect}${HUB_BUNDLE_PATH}`;
    const look = Effect.gen(function* () {
      const found = yield* bundleAt(manifestUrl);
      const now = yield* SubscriptionRef.updateAndGet(seen, (was) => ({
        ...was,
        live: found,
      }));
      if (found === null || found.id === running.id || now.update !== 'Ready')
        return;
      yield* SubscriptionRef.update(seen, (was) => ({
        ...was,
        update: 'Installing' as const,
      }));
      const installed = yield* Effect.result(
        local.install({ name: HUB_PAGE, manifestUrl }),
      );
      const ready =
        installed._tag === 'Success' &&
        installed.success.version !== running.id;
      yield* SubscriptionRef.update(seen, (was) => ({
        ...was,
        update: ready ? ('UpdateReady' as const) : ('Ready' as const),
      }));
    });
    const reload = SubscriptionRef.changes(seen).pipe(
      Stream.filter(({ update }) => update === 'UpdateReady'),
      Stream.take(1),
      Stream.runForEach(() =>
        hidden.pipe(
          Effect.andThen(
            SubscriptionRef.update(seen, (was) => ({
              ...was,
              update: 'Updating' as const,
            })),
          ),
          Effect.andThen(local.useHub(HUB_PAGE)),
          Effect.ignore,
        ),
      ),
    );
    yield* Effect.forkScoped(
      look.pipe(
        Effect.repeat(Schedule.spaced(CHECK_EVERY)),
        Effect.delay(firstCheckAfter),
      ),
    );
    yield* Effect.forkScoped(reload);
    return Versions.of({
      seen: SubscriptionRef.changes(seen).pipe(Stream.changesWith(sameSeen)),
    });
  });

export const versionsLayer = Layer.effect(
  Versions,
  Effect.gen(function* () {
    const { phone, connect } = yield* Place;
    return phone === null
      ? inBrowser
      : yield* onPhone(connect, phone, FIRST_CHECK_AFTER);
  }),
);
