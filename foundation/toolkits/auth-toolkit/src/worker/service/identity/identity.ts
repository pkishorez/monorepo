import type { BetterAuthOptions } from 'better-auth';
import {
  admin,
  bearer,
  deviceAuthorization,
  multiSession,
} from 'better-auth/plugins';
import { AUTH_PAGES } from '../../../shared/index.js';
import {
  codeHash,
  COOKIE_CACHE_SECONDS,
  DEFAULT_MAX_ACCOUNTS,
  isFakeGoogle,
  notesIn,
  notesPlugin,
  type Apps,
  type Google,
} from '../shared/index.js';

const DEVICE_TOKEN = '/device/token';

const redeemed = (body: unknown) =>
  (body ?? {}) as { readonly client_id: string; readonly device_code: string };

export const identityOptions = (config: {
  google: Google;
  apps: Apps;
  maxAccounts?: number | undefined;
}): BetterAuthOptions =>
  ({
    socialProviders: isFakeGoogle(config.google)
      ? {}
      : { google: { ...config.google, prompt: 'select_account' } },
    session: {
      storeSessionInDatabase: true,
      cookieCache: { enabled: true, maxAge: COOKIE_CACHE_SECONDS },
      additionalFields: {
        app: { type: 'string', required: false, input: false },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session, ctx) =>
            ctx?.path === DEVICE_TOKEN
              ? { data: { ...session, app: redeemed(ctx.body).client_id } }
              : undefined,
          after: async (session, ctx) => {
            if (ctx?.path !== DEVICE_TOKEN) return;
            await notesIn(ctx.context.adapter).giveToSignIn(
              await codeHash(redeemed(ctx.body).device_code),
              session,
            );
          },
        },
      },
    },
    verification: { storeInDatabase: true },
    rateLimit: { enabled: false },
    onAPIError: { errorURL: AUTH_PAGES.error },
    plugins: [
      admin(),
      bearer(),
      deviceAuthorization({
        verificationUri: AUTH_PAGES.device,
        validateClient: (id) => config.apps.named(id)?.kind === 'cli',
        ...(isFakeGoogle(config.google) ? { interval: '1s' } : {}),
      }),
      multiSession({
        maximumSessions: isFakeGoogle(config.google)
          ? Number.MAX_SAFE_INTEGER
          : (config.maxAccounts ?? DEFAULT_MAX_ACCOUNTS),
      }),
      notesPlugin(),
      ...(isFakeGoogle(config.google) ? [config.google.plugin] : []),
    ],
  }) satisfies BetterAuthOptions;
