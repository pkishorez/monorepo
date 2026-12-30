import { stripVTControlCharacters } from 'node:util';
import { Effect } from 'effect';
import { PlaywrightFailed } from '../contract/index.js';

export const failed = (cause: unknown) =>
  new PlaywrightFailed({
    message: stripVTControlCharacters(
      cause instanceof Error ? cause.message : String(cause),
    ).trim(),
  });

export const attempt = <A>(work: () => Promise<A>) =>
  Effect.tryPromise({ try: work, catch: failed });
