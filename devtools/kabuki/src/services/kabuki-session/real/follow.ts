import { Effect, Queue, Stream } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';

const DRAWN_AFTER = 50;
const LOOK_AGAIN = 1000;

export const following = <A>(
  app: AppRuntime,
  read: () => A | undefined,
): Stream.Stream<A> => {
  let last: string | undefined;
  return Stream.callback<A>(
    (queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          let waiting: ReturnType<typeof setTimeout> | undefined;
          const tell = () => {
            clearTimeout(waiting);
            waiting = setTimeout(tell, LOOK_AGAIN);
            const now = read();
            if (now === undefined) return;
            const text = JSON.stringify(now);
            if (text === last) return;
            last = text;
            Queue.offerUnsafe(queue, now);
          };
          let soon: ReturnType<typeof setTimeout> | undefined;
          const unsubscribe = app.subscribe(() => {
            soon ??= setTimeout(() => {
              soon = undefined;
              tell();
            }, DRAWN_AFTER);
          });
          tell();
          return () => {
            unsubscribe();
            clearTimeout(waiting);
            clearTimeout(soon);
          };
        }),
        (stop) => Effect.sync(stop),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  );
};
