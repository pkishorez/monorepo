import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { codeHash } from '../shared/index.js';

const REFRESH_TOKEN = 'oauthRefreshToken';

interface Issued {
  readonly userId: string;
  readonly clientId: string;
}

export const stillAllowed = (): BetterAuthPlugin => ({
  id: 'kestack-still-allowed',
  hooks: {
    after: [
      {
        matcher: (ctx) => ctx.path === '/oauth2/token',
        handler: createAuthMiddleware(async (ctx) => {
          const answer = ctx.context.returned as
            | { readonly refresh_token?: unknown }
            | undefined;
          if (typeof answer?.refresh_token !== 'string') return;
          const { adapter } = ctx.context;
          const issued = await adapter.findOne<Issued>({
            model: REFRESH_TOKEN,
            where: [
              { field: 'token', value: await codeHash(answer.refresh_token) },
            ],
          });
          const where = issued && [
            { field: 'userId', value: issued.userId },
            { field: 'clientId', value: issued.clientId },
          ];
          if (
            where &&
            (await adapter.findOne({ model: 'oauthConsent', where }))
          )
            return;
          if (where)
            await adapter.updateMany({
              model: REFRESH_TOKEN,
              where,
              update: { revoked: new Date() },
            });
          throw new APIError('BAD_REQUEST', {
            error: 'invalid_grant',
            error_description: 'The person removed this app.',
          });
        }),
      },
    ],
  },
});
