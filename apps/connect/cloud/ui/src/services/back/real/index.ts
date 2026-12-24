import { Effect, Layer } from 'effect';
import { Back } from '../contract/index.ts';

const DEPTH = 'connectDepth';

const depth = () => {
  const { [DEPTH]: at }: { readonly [DEPTH]?: number } = history.state ?? {};
  return at ?? 0;
};

export const historyBackLayer = Layer.effect(Back)(
  Effect.gen(function* () {
    const waiting: Array<() => void> = [];
    let isMoving = false;

    const matchHistory = () => {
      if (isMoving) return;
      while (depth() < waiting.length)
        history.pushState({ ...history.state, [DEPTH]: depth() + 1 }, '');
      if (depth() === waiting.length) return;
      isMoving = true;
      history.go(waiting.length - depth());
    };

    const moved = () => {
      if (isMoving) isMoving = false;
      else while (waiting.length > depth()) waiting.pop()?.();
      matchHistory();
    };

    yield* Effect.acquireRelease(
      Effect.sync(() => addEventListener('popstate', moved)),
      () => Effect.sync(() => removeEventListener('popstate', moved)),
    );
    matchHistory();

    return {
      pressed: Effect.callback<void>((resume) => {
        const answer = () => resume(Effect.void);
        waiting.push(answer);
        matchHistory();
        return Effect.sync(() => {
          waiting.splice(waiting.indexOf(answer), 1);
          matchHistory();
        });
      }),
    };
  }),
);
