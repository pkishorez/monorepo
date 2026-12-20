import { Effect } from 'effect';

export const hostname: Effect.Effect<string | undefined> = Effect.promise(() =>
  import('node:os').then((os) => os.hostname()).catch(() => undefined),
);
