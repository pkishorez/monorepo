import { Data, Duration, Effect } from 'effect';
import { LIVE_QUIET, type LivePlugins, readLine } from './line.js';
import { nextReturn, type Sight } from './sight.js';

export type Live =
  | { readonly _tag: 'Opening' }
  | { readonly _tag: 'Live'; readonly plugins: LivePlugins }
  | { readonly _tag: 'Down' }
  | { readonly _tag: 'Unreached' }
  | { readonly _tag: 'Untold' };

export type OpenLine = (signal: AbortSignal) => Promise<Response>;

class Broke extends Data.TaggedError('Broke')<{
  readonly live: Extract<Live['_tag'], 'Down' | 'Unreached' | 'Untold'>;
}> {}

const AGAIN_AFTER = [1, 2, 5, 10, 15, 30, 60];

const SOONEST = Duration.seconds(5);

const TOO_OLD = 409;

const NOT_YOURS = new Set([401, 403, 404]);

const liveOf = (status: number) =>
  status === TOO_OLD ? 'Untold' : NOT_YOURS.has(status) ? 'Unreached' : 'Down';

const OPENS_WITHIN = 15_000;

const within = <A>(read: Effect.Effect<A, Broke>, most: number) =>
  Effect.timeoutOrElse(read, {
    duration: Duration.millis(most),
    orElse: () => Effect.fail(new Broke({ live: 'Down' })),
  });

const aborting = Effect.acquireRelease(
  Effect.sync(() => new AbortController()),
  (controller) => Effect.sync(() => controller.abort()),
);

const lineOnce = (
  open: OpenLine,
  heard: (plugins: LivePlugins) => Effect.Effect<void>,
): Effect.Effect<never, Broke> =>
  Effect.gen(function* () {
    const { signal } = yield* aborting;
    const answer = yield* within(
      Effect.tryPromise({
        try: () => open(signal),
        catch: () => new Broke({ live: 'Unreached' }),
      }),
      OPENS_WITHIN,
    );
    if (!answer.ok || answer.body === null)
      return yield* new Broke({ live: liveOf(answer.status) });
    const reader = answer.body.getReader();
    const decoder = new TextDecoder();
    let held = '';
    while (true) {
      const { done, value } = yield* within(
        Effect.tryPromise({
          try: () => reader.read(),
          catch: () => new Broke({ live: 'Down' }),
        }),
        LIVE_QUIET,
      );
      if (done) return yield* new Broke({ live: 'Down' });
      const lines = `${held}${decoder.decode(value, { stream: true })}`.split(
        '\n',
      );
      held = lines.pop() ?? '';
      const last = lines.findLast((line) => line !== '');
      const line = last === undefined ? null : readLine(last);
      if (line !== null) yield* heard(line.plugins);
    }
  }).pipe(Effect.scoped);

export const follow = (options: {
  readonly open: OpenLine;
  readonly sight: Sight;
  readonly say: (live: Live) => Effect.Effect<void>;
}): Effect.Effect<never> =>
  Effect.gen(function* () {
    const { open, sight, say } = options;
    let tries = 0;
    while (true) {
      let wasLive = false;
      const { live } = yield* Effect.flip(
        lineOnce(open, (plugins) => {
          wasLive = true;
          tries = 0;
          return say({ _tag: 'Live', plugins });
        }),
      );
      if (!wasLive) yield* say({ _tag: live });
      const wait = Duration.seconds(
        AGAIN_AFTER[Math.min(tries, AGAIN_AFTER.length - 1)]!,
      );
      tries += 1;
      yield* wasLive
        ? Effect.sleep(wait)
        : Effect.raceFirst(
            Effect.andThen(Effect.sleep(wait), sight.shown),
            nextReturn(sight, SOONEST),
          );
    }
  });
