import {
  Duration,
  Effect,
  FiberMap,
  Option,
  type Scope,
  Semaphore,
  Stream,
  SubscriptionRef,
} from 'effect';
import { follow, type Live, type OpenLine } from './follow.js';
import { nextReturn, type Sight } from './sight.js';

export type Lives = Readonly<Record<string, Live>>;

export interface Kept<A> {
  readonly answer: Option.Option<A>;
  readonly failed: string | null;
  readonly lives: Lives;
}

export interface Keeper<A> {
  readonly changes: Stream.Stream<Kept<A>>;
  readonly ask: Effect.Effect<void>;
}

const ASK_ANYWAY = Duration.minutes(5);

const AGAIN_AFTER = [2, 5, 5, 10, 15, 30, 60, 120, 300];

const MOST_WHILE_FAILED = 60;

const RETURN_AFTER = Duration.seconds(30);

const isUnreached = (lives: Lives) =>
  Object.values(lives).some(({ _tag }) => _tag === 'Unreached');

export const keep = <A>(options: {
  readonly ask: Effect.Effect<A, string>;
  readonly computers: (answer: A) => ReadonlyArray<string>;
  readonly isStale: (answer: A, lives: Lives) => boolean;
  readonly open: (computer: string) => OpenLine;
  readonly sight: Sight;
}): Effect.Effect<Keeper<A>, never, Scope.Scope> =>
  Effect.gen(function* () {
    const { sight } = options;
    const kept = yield* SubscriptionRef.make<Kept<A>>({
      answer: Option.none(),
      failed: null,
      lives: {},
    });
    const lines = yield* FiberMap.make<string>();
    const oneAtATime = yield* Semaphore.make(1);

    const heard = (computer: string) => (live: Live) =>
      SubscriptionRef.update(kept, (now) =>
        Object.hasOwn(now.lives, computer)
          ? { ...now, lives: { ...now.lives, [computer]: live } }
          : now,
      );

    const followed = (computers: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        for (const followedNow of [...lines].map(([computer]) => computer))
          if (!computers.includes(followedNow))
            yield* FiberMap.remove(lines, followedNow);
        for (const computer of computers)
          yield* FiberMap.run(
            lines,
            computer,
            follow({
              open: options.open(computer),
              sight,
              say: heard(computer),
            }),
            { onlyIfMissing: true },
          );
      });

    const ask = Effect.gen(function* () {
      const answer = yield* Effect.result(options.ask);
      if (answer._tag === 'Failure')
        return yield* SubscriptionRef.update(kept, (now) => ({
          ...now,
          failed: answer.failure,
        }));
      const computers = options.computers(answer.success);
      yield* SubscriptionRef.update(kept, ({ lives }) => ({
        answer: Option.some(answer.success),
        failed: null,
        lives: Object.fromEntries(
          computers.map((computer) => [
            computer,
            lives[computer] ?? ({ _tag: 'Opening' } as const),
          ]),
        ),
      }));
      yield* followed(computers);
    }).pipe(oneAtATime.withPermit);

    const isTroubled = ({ answer, failed, lives }: Kept<A>) =>
      failed !== null ||
      isUnreached(lives) ||
      Option.exists(answer, (found) => options.isStale(found, lives));

    const troubled = SubscriptionRef.changes(kept).pipe(
      Stream.filter(isTroubled),
      Stream.take(1),
      Stream.runDrain,
    );

    yield* Effect.forkScoped(
      Effect.gen(function* () {
        let tries = 0;
        while (true) {
          yield* ask;
          const now = yield* SubscriptionRef.get(kept);
          tries = isTroubled(now) ? tries + 1 : 0;
          const again = Duration.seconds(
            Math.min(
              AGAIN_AFTER[Math.min(tries, AGAIN_AFTER.length - 1)]!,
              now.failed === null ? Infinity : MOST_WHILE_FAILED,
            ),
          );
          yield* Effect.raceAllFirst([
            Effect.andThen(Effect.sleep(ASK_ANYWAY), sight.shown),
            troubled.pipe(
              Effect.andThen(Effect.sleep(again)),
              Effect.andThen(sight.shown),
            ),
            nextReturn(sight, RETURN_AFTER),
          ]);
        }
      }),
    );

    return { changes: SubscriptionRef.changes(kept), ask };
  });
