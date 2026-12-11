import {
  type Duration,
  Effect,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';

export interface Sight {
  readonly shown: Effect.Effect<void>;
  readonly returns: Stream.Stream<void>;
}

interface Heard {
  readonly addEventListener: (name: string, run: () => void) => void;
  readonly removeEventListener: (name: string, run: () => void) => void;
}

interface PageDocument extends Heard {
  readonly visibilityState: string;
  readonly documentElement: unknown;
}

interface Watcher {
  readonly observe: (element: unknown) => void;
  readonly disconnect: () => void;
}

interface Browser {
  readonly window?: Partial<Heard>;
  readonly document?: PageDocument;
  readonly IntersectionObserver?: new (
    changed: (
      entries: ReadonlyArray<{ readonly isIntersecting: boolean }>,
    ) => void,
  ) => Watcher;
}

const listening = (target: Heard, name: string, run: () => void) =>
  Effect.acquireRelease(
    Effect.sync(() => target.addEventListener(name, run)),
    () => Effect.sync(() => target.removeEventListener(name, run)),
  );

const isHeard = (target: Partial<Heard> | undefined): target is Heard =>
  typeof target?.addEventListener === 'function';

export const sightHere: Effect.Effect<Sight, never, Scope.Scope> = Effect.gen(
  function* () {
    const { window, document, IntersectionObserver } =
      globalThis as unknown as Browser;
    let drawn = true;
    const seen = () =>
      drawn &&
      (document === undefined || document.visibilityState !== 'hidden');
    const shown = yield* SubscriptionRef.make(seen());
    const returned = yield* SubscriptionRef.make(0);
    const look = () => Effect.runSync(SubscriptionRef.set(shown, seen()));
    const back = () => {
      look();
      if (seen())
        Effect.runSync(SubscriptionRef.update(returned, (count) => count + 1));
    };
    if (isHeard(document)) yield* listening(document, 'visibilitychange', back);
    if (isHeard(window)) {
      yield* listening(window, 'online', back);
      yield* listening(window, 'focus', back);
    }
    if (document !== undefined && IntersectionObserver !== undefined)
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const watcher = new IntersectionObserver((entries) => {
            const last = entries.at(-1);
            if (last === undefined || last.isIntersecting === drawn) return;
            drawn = last.isIntersecting;
            back();
          });
          watcher.observe(document.documentElement);
          return watcher;
        }),
        (watcher) => Effect.sync(() => watcher.disconnect()),
      );
    return {
      shown: SubscriptionRef.changes(shown).pipe(
        Stream.filter((now) => now),
        Stream.take(1),
        Stream.runDrain,
      ),
      returns: SubscriptionRef.changes(returned).pipe(
        Stream.drop(1),
        Stream.map(() => undefined),
      ),
    };
  },
);

export const alwaysSeen: Sight = {
  shown: Effect.void,
  returns: Stream.never,
};

export const nextReturn = (
  { returns }: Sight,
  after: Duration.Duration,
): Effect.Effect<void> =>
  Effect.sleep(after).pipe(
    Effect.andThen(Stream.runHead(returns)),
    Effect.andThen((found) =>
      found._tag === 'None' ? Effect.never : Effect.void,
    ),
  );
