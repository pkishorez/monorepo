import type { BetterAuthOptions } from 'better-auth';
import {
  admin,
  bearer,
  deviceAuthorization,
  multiSession,
} from 'better-auth/plugins';
import { AUTH_PAGES } from '../../../shared/index.js';
import {
  COOKIE_CACHE_SECONDS,
  DEFAULT_MAX_ACCOUNTS,
  isFakeGoogle,
  type Google,
} from '../shared/index.js';

export const identityOptions = (config: {
  google: Google;
  maxAccounts?: number | undefined;
}): BetterAuthOptions =>
  ({
    socialProviders: isFakeGoogle(config.google)
      ? {}
      : { google: { ...config.google, prompt: 'select_account' } },
    session: {
      storeSessionInDatabase: true,
      cookieCache: { enabled: true, maxAge: COOKIE_CACHE_SECONDS },
    },
    verification: { storeInDatabase: true },
    rateLimit: { enabled: false },
    onAPIError: { errorURL: AUTH_PAGES.error },
    plugins: [
      admin(),
      bearer(),
      deviceAuthorization({ verificationUri: AUTH_PAGES.device }),
      multiSession({
        maximumSessions: isFakeGoogle(config.google)
          ? Number.MAX_SAFE_INTEGER
          : (config.maxAccounts ?? DEFAULT_MAX_ACCOUNTS),
      }),
      ...(isFakeGoogle(config.google) ? [config.google.plugin] : []),
    ],
  }) satisfies BetterAuthOptions;
