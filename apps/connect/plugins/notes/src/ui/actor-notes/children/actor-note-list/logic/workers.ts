import { Clock, Effect } from 'effect';

export const data = {
  now: {
    read: ({ set }: { readonly set: (now: number) => Effect.Effect<void> }) =>
      Clock.currentTimeMillis.pipe(
        Effect.flatMap(set),
        Effect.andThen(Effect.sleep('1 minute')),
        Effect.forever,
      ),
  },
};
