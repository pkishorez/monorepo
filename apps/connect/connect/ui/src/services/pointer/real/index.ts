import { Effect, Layer, Queue, Stream } from 'effect';
import { Pointer } from '../contract/index.ts';

const TOUCH = '(pointer: coarse)';

export const devicePointerLayer = Layer.succeed(Pointer)({
  isTouch: Stream.callback<boolean>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const query = matchMedia(TOUCH);
        const tell = () => Queue.offerUnsafe(queue, query.matches);
        query.addEventListener('change', tell);
        tell();
        return () => query.removeEventListener('change', tell);
      }),
      (stop) => Effect.sync(stop),
    ),
  ),
});
