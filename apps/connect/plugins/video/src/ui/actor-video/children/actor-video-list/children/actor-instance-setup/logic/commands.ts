import { Cause, Effect, Exit } from 'effect';
import { Command } from '@kestack/kabuki';
import { videoAt } from '../../../../../logic/shared/index.ts';
import { CookiesArgs, KeyArgs } from './shared/index.ts';

const UNREACHED =
  'Couldn’t reach its Computer. Check that it’s online, then try again.';

const cookiesFailure = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'CookiesFailed' &&
    'message' in error
    ? `Couldn’t use that browser’s sign-in. ${String(error.message)}`
    : UNREACHED;
};

export const retry = Command.make('retry', {
  args: KeyArgs,
  run: ({ key }) =>
    Effect.map(
      Effect.exit(
        Effect.scoped(
          Effect.flatMap(videoAt(key), (video) => video.RetrySetup()),
        ),
      ),
      (exit) => ({
        _tag: 'Ended' as const,
        busy: 'retry' as const,
        failed: Exit.isSuccess(exit) ? null : UNREACHED,
      }),
    ),
});

export const setCookies = Command.make('setCookies', {
  args: CookiesArgs,
  run: ({ key, browser }) =>
    Effect.map(
      Effect.exit(
        Effect.scoped(
          Effect.flatMap(videoAt(key), (video) =>
            video.SetCookies({ browser }),
          ),
        ),
      ),
      (exit) => ({
        _tag: 'Ended' as const,
        busy: 'cookies' as const,
        failed: cookiesFailure(exit),
      }),
    ),
});
