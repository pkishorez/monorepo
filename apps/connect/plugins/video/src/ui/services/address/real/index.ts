import { Effect, Layer, SubscriptionRef } from 'effect';
import { Address } from '../contract/index.ts';

const PARAM = 'add';

const here = () => {
  try {
    const href = globalThis.location?.href;
    return href === undefined ? null : new URL(href);
  } catch {
    return null;
  }
};

export const layer = Layer.effect(
  Address,
  Effect.gen(function* () {
    const asked = yield* SubscriptionRef.make(
      here()?.searchParams.get(PARAM) ?? null,
    );
    return {
      asked: SubscriptionRef.changes(asked),
      drop: Effect.andThen(
        Effect.sync(() => {
          const url = here();
          if (url === null || !url.searchParams.has(PARAM)) return;
          url.searchParams.delete(PARAM);
          globalThis.history.replaceState(
            globalThis.history.state,
            '',
            url.href,
          );
        }),
        SubscriptionRef.set(asked, null),
      ),
    };
  }),
);
