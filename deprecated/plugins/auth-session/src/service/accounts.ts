import { Effect, Layer } from 'effect';
import {
  browser,
  type BrowserOptions,
} from '@kestack/auth-toolkit/client/browser';
import type { AccountsLayer } from '@kestack/auth-toolkit/client';
import type { AppConfig } from '@kestack/web-platform/config';
import { AuthSession } from './service.ts';

export interface AccountsOptions extends Omit<BrowserOptions, 'sheet'> {
  readonly app: Pick<AppConfig, 'id'>;
}

export const accounts = ({ app, ...options }: AccountsOptions): AccountsLayer =>
  Layer.unwrap(
    Effect.map(AuthSession.signInSheet(app.id), (sheet) =>
      browser({ ...options, sheet }),
    ),
  ).pipe(Layer.provide(AuthSession.layer));
