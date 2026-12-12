import { Effect, Layer } from 'effect';
import { Ids, type Kind } from '../contract/index.ts';

export const counted = Layer.sync(Ids, () => {
  const counts = new Map<Kind, number>();
  return Ids.of({
    next: (kind) =>
      Effect.sync(() => {
        const count = (counts.get(kind) ?? 0) + 1;
        counts.set(kind, count);
        return `${kind}-${count}`;
      }),
  });
});
