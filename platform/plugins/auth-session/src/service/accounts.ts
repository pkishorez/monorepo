import { Effect, Layer } from 'effect';
import {
  browser,
  type BrowserOptions,
} from '@kestack/auth-toolkit/client/browser';
import type { AccountsLayer } from '@kestack/auth-toolkit/client';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import { AuthSession } from './service.ts';

export interface AccountsOptions extends Omit<BrowserOptions, 'sheet'> {
  readonly shell: Pick<ShellConfig, 'id'>;
}

export const accounts = ({
  shell,
  ...options
}: AccountsOptions): AccountsLayer =>
  Layer.unwrap(
    Effect.map(AuthSession.signInSheet(shell.id), (sheet) =>
      browser({ ...options, sheet }),
    ),
  ).pipe(Layer.provide(AuthSession.layer));
