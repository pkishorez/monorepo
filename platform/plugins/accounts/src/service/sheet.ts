import type { SignInSheet } from '@kestack/auth-toolkit/client/browser';
import { Effect } from 'effect';
import type { AccountsPlugin, Reason } from '../contract/index.ts';

const reasonOf = (error: unknown): Reason =>
  typeof error === 'object' &&
  error !== null &&
  'code' in error &&
  error.code === 'Cancelled'
    ? 'Cancelled'
    : 'Failed';

export const sheetOver = (
  plugin: AccountsPlugin,
  scheme: string,
): SignInSheet => ({
  scheme,
  available: Effect.succeed(true),
  open: (url, ended) =>
    Effect.tryPromise({
      try: () => plugin.open({ url, scheme: ended }),
      catch: reasonOf,
    }).pipe(Effect.map((answer) => answer.url)),
});
