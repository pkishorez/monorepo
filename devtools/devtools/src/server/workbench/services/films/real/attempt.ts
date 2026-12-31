import { Effect } from 'effect';
import { FilmFailed } from '../contract/index.js';

export const failed = (message: string) => new FilmFailed({ message });

export const attempt = <A>(work: () => Promise<A>) =>
  Effect.tryPromise({
    try: work,
    catch: (cause) =>
      failed(cause instanceof Error ? cause.message : String(cause)),
  });
