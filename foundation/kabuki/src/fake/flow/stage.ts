import { Clock, Context, Effect, Layer, Scheduler } from 'effect';
import type { Runtime, Snapshot } from '../../core/index.ts';
import { makeClock } from '../clock.ts';
import type { WorldClock } from '../clock.ts';
import { makeQueue } from '../queue.ts';
import type { Queue } from '../queue.ts';

/** What a Stage needs of a FakeWorld. */
interface Controlled {
  control(
    fake: string,
    control: string,
    payload: unknown,
  ): Effect.Effect<'done', string>;
}

/** Where a Flow plays: an app in a browser, on the Fake World its Layer serves. */
export interface FlowStage {
  readonly world: Controlled;
  /** The work of the app it opens: what `open` builds runs on its Scheduler. */
  readonly queue: Queue;
  /** The time of what `open` builds: real time, until a Flow plays at another. */
  readonly clock: WorldClock;
  /** Where the app is drawn; absent where there is no page. */
  readonly screen?: ParentNode;
  /**
   * Opens the app anew, not started and not drawn yet: its world is built again,
   * and `before` runs on it.
   *
   * Fails with `before`'s reason, or why the app could not be opened.
   */
  readonly open: (
    before: Effect.Effect<void, string>,
  ) => Effect.Effect<Runtime<any>, string>;
  /** Draws the app `open` opened. */
  readonly draw: () => void;
  /** Draws a Snapshot over it, where a tap is answered and no work runs. */
  readonly look: (snapshot: Snapshot<any>) => void;
  /** The app as it is open now. */
  readonly runtime: () => Runtime<any> | null;
}

/** What a Stage needs of the app: its `AppRuntime`, as `@kestack/kabuki/app` gives it. */
export interface Reopens {
  reopen(options: {
    readonly before?: Effect.Effect<void, unknown>;
    readonly provide?: Layer.Layer<never, never, never>;
    readonly running?: boolean;
    readonly drawn?: boolean;
  }): Promise<Runtime<any>>;
  draw(): void;
  readonly runtime: Runtime<any> | null;
  seek(snapshot: Snapshot<any>, options: { readonly answers: boolean }): void;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/**
 * The Stage of an app in a browser, over its `AppRuntime` and the FakeWorld its
 * Layer serves.
 *
 * The app is opened all the same when what it opens with is refused, so it is
 * there to use.
 */
export const stage = (app: Reopens, world: Controlled): FlowStage => {
  const queue = makeQueue();
  const clock = makeClock();
  const provide = Layer.succeedContext(
    Context.make(Scheduler.Scheduler, queue.scheduler).pipe(
      Context.add(Clock.Clock, clock),
    ),
  );
  const caughtUp = (before: Effect.Effect<void, string>) =>
    Effect.suspend(() => {
      clock.forward(Date.now() - clock.now());
      return before;
    });
  return {
    world,
    queue,
    clock,
    draw: () => app.draw(),
    look: (snapshot) => app.seek(snapshot, { answers: true }),
    runtime: () => app.runtime,
    ...(typeof document === 'undefined' ? {} : { screen: document }),
    open: (before) =>
      Effect.gen(function* () {
        let refused: string | undefined;
        const runtime = yield* Effect.tryPromise({
          try: () =>
            app.reopen({
              before: Effect.catch(caughtUp(before), (reason) =>
                Effect.sync(() => void (refused = reason)),
              ),
              provide,
              running: false,
              drawn: false,
            }),
          catch: messageOf,
        });
        if (refused === undefined) return runtime;
        yield* Effect.promise(() => runtime.start());
        return yield* Effect.fail(refused);
      }),
  };
};
