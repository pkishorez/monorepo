import { Effect } from 'effect';

export const claim = (name: string) =>
  Effect.callback<() => void>((resume) => {
    if (!('locks' in navigator)) return resume(Effect.succeed(() => {}));
    const stop = new AbortController();
    void navigator.locks
      .request(
        `connect/${name}`,
        { signal: stop.signal },
        () => new Promise<void>((done) => resume(Effect.succeed(done))),
      )
      .catch(() => {});
    return Effect.sync(() => stop.abort());
  });

export const alone =
  (name: string) =>
  <A, E, R>(work: Effect.Effect<A, E, R>) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(restore(claim(name)), (letGo) =>
        Effect.ensuring(work, Effect.sync(letGo)),
      ),
    );
