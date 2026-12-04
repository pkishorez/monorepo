import { Effect } from 'effect';

export const data = {
  storage: {
    read: ({
      set,
    }: {
      readonly set: (bytes: number | null) => Effect.Effect<void>;
    }) =>
      Effect.promise(async () => {
        const estimate = await navigator.storage?.estimate?.();
        return estimate?.usage ?? null;
      }).pipe(Effect.flatMap(set)),
  },
};
