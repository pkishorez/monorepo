import { Effect, Layer } from 'effect';
import {
  browser,
  type BrowserOptions,
} from '@kestack/auth-toolkit/client/browser';
import type { AccountsLayer } from '@kestack/auth-toolkit/client';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import { AuthSession } from './service.ts';

/** `browser`'s options, with the app's shells in place of a `sheet`. */
export interface AccountsOptions extends Omit<BrowserOptions, 'sheet'> {
  /** The app's shells: their `id` is the scheme sign-in ends on, which the Auth Worker lists in `nativeSchemes`. */
  readonly shell: Pick<ShellConfig, 'id'>;
}

/**
 * auth-toolkit's Accounts for a page that may run in a shell: in a browser
 * it is `browser({ url })`, and in any shell, whose web view Google
 * refuses, every sign-in goes through the system's sign-in sheet and
 * completes in place. The app provides this one Layer everywhere.
 */
export const accounts = ({
  shell,
  ...options
}: AccountsOptions): AccountsLayer =>
  Layer.unwrap(
    Effect.map(AuthSession.signInSheet(shell.id), (sheet) =>
      browser({ ...options, sheet }),
    ),
  ).pipe(Layer.provide(AuthSession.layer));
