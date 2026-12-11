import {
  Effect,
  Layer,
  Option,
  Schedule,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { type Build, type Seen, Versions } from '../contract/index.ts';
import { type Reported, reported } from './report.tsx';

export { PwaReport } from './report.tsx';

const VERSION_PATH = '/rpc/version';

const CHECK_EVERY = '1 minute';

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

export const versionsLayer = Layer.succeed(
  Versions,
  Versions.of({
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
  }),
);
