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
      onSome: ({ commit, deployedAt }) => ({ commit, at: deployedAt ?? null }),
    }),
  ),
  Effect.orElseSucceed(() => null),
);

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
      Stream.map(([now, found]) => ({
        running: now.running,
        live: found,
        update: now.update,
      })),
      Stream.changesWith(sameSeen),
    ),
    reload: Effect.flatMap(SubscriptionRef.get(reported), (now) =>
      now?.update === 'UpdateReady'
        ? Effect.promise(now.apply)
        : Effect.sync(() => location.reload()),
    ),
  }),
);
