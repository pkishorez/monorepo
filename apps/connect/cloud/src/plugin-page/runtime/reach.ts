import {
  Clock,
  Duration,
  Effect,
  Option,
  Queue,
  Schema,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Reached } from '../../server/rpc/reach/contract/index.ts';

export type Reaching =
  | { readonly _tag: 'Checking' }
  | { readonly _tag: 'SignedOut'; readonly signIn: string | null }
  | { readonly _tag: 'NotAPage' }
  | { readonly _tag: 'Offline' }
  | {
      readonly _tag: 'Reached';
      readonly reached: Reached;
      readonly live: boolean;
      readonly savedAt: number;
    };

export type ReachRefused = 'SignedOut' | 'NotAPage' | 'Unreachable';

export interface SavedReach {
  readonly reached: Reached;
  readonly savedAt: number;
}

export interface ReachMemory {
  readonly read: Effect.Effect<SavedReach | null>;
  readonly write: (saved: SavedReach) => Effect.Effect<void>;
  readonly clear: Effect.Effect<void>;
}

export interface ReachOptions {
  readonly ask: Effect.Effect<Reached, ReachRefused>;
  readonly signIn: Effect.Effect<string | null>;
  readonly memory: ReachMemory;
  readonly every?: Duration.Input;
  readonly calm?: Duration.Input;
}

export interface ReachLoop {
  readonly reaching: SubscriptionRef.SubscriptionRef<Reaching>;
  readonly reask: Effect.Effect<void>;
}

const EVERY = '10 seconds';

const CALM = '1 second';

const unreachable = (now: Reaching, saved: SavedReach | null): Reaching =>
  now._tag === 'Reached'
    ? { ...now, live: false }
    : saved === null
      ? { _tag: 'Offline' }
      : { _tag: 'Reached', ...saved, live: false };

export const reachLoop = (
  options: ReachOptions,
): Effect.Effect<ReachLoop, never, Scope.Scope> =>
  Effect.gen(function* () {
    const saved = yield* options.memory.read;
    const reaching = yield* SubscriptionRef.make<Reaching>(
      saved === null
        ? { _tag: 'Checking' }
        : { _tag: 'Reached', ...saved, live: false },
    );
    const wake = yield* Queue.sliding<void>(1);
    const answered = (reached: Reached) =>
      Effect.gen(function* () {
        const savedAt = yield* Clock.currentTimeMillis;
        yield* options.memory.write({ reached, savedAt });
        yield* SubscriptionRef.set(reaching, {
          _tag: 'Reached',
          reached,
          live: true,
          savedAt,
        });
      });
    const refused = (why: ReachRefused) =>
      Effect.gen(function* () {
        if (why === 'SignedOut') {
          yield* options.memory.clear;
          const signIn = yield* options.signIn;
          return yield* SubscriptionRef.set(reaching, {
            _tag: 'SignedOut',
            signIn,
          });
        }
        if (why === 'NotAPage')
          return yield* SubscriptionRef.set(reaching, { _tag: 'NotAPage' });
        const now = yield* SubscriptionRef.get(reaching);
        const kept = yield* options.memory.read;
        yield* SubscriptionRef.set(reaching, unreachable(now, kept));
      });
    const askOnce = options.ask.pipe(
      Effect.matchEffect({ onSuccess: answered, onFailure: refused }),
    );
    const every = Duration.fromInputUnsafe(options.every ?? EVERY);
    const calm = Duration.fromInputUnsafe(options.calm ?? CALM);
    yield* Effect.forkScoped(
      Effect.forever(
        Effect.gen(function* () {
          yield* askOnce;
          yield* Effect.sleep(calm);
          yield* Effect.raceFirst(
            Effect.sleep(Duration.subtract(every, calm)),
            Queue.take(wake),
          );
        }),
      ),
    );
    return {
      reaching,
      reask: Effect.asVoid(Queue.offer(wake, undefined)),
    };
  });

const SavedJson = Schema.fromJsonString(
  Schema.Struct({ reached: Reached.schema, savedAt: Schema.Finite }),
);

export const storageMemory = (
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  key: string,
): ReachMemory => ({
  read: Effect.sync(() => {
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }).pipe(
    Effect.flatMap((text) =>
      text === null
        ? Effect.succeed(null)
        : Effect.map(
            Schema.decodeUnknownOption(SavedJson)(text).pipe(Effect.succeed),
            Option.getOrNull,
          ),
    ),
  ),
  write: (saved) =>
    Effect.sync(() => {
      try {
        storage?.setItem(key, Schema.encodeSync(SavedJson)(saved));
      } catch {
        return;
      }
    }),
  clear: Effect.sync(() => {
    try {
      storage?.removeItem(key);
    } catch {
      return;
    }
  }),
});

export const reachedNow = (
  reaching: SubscriptionRef.SubscriptionRef<Reaching>,
) =>
  SubscriptionRef.changes(reaching).pipe(
    Stream.filter(
      (now): now is Extract<Reaching, { _tag: 'Reached' }> =>
        now._tag === 'Reached',
    ),
  );
