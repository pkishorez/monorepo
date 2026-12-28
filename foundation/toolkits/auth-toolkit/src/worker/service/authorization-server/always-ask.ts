import type { BetterAuthPlugin } from 'better-auth';
import { createAuthMiddleware } from 'better-auth/api';

const alwaysAsking = (prompt: unknown) =>
  [
    ...new Set([
      ...(typeof prompt === 'string' ? prompt.split(' ') : []),
      'consent',
    ]),
  ]
    .filter((each) => each && each !== 'none')
    .join(' ');

export const alwaysAsk = (): BetterAuthPlugin => ({
  id: 'kestack-always-ask',
  hooks: {
    before: [
      {
        matcher: (ctx) => ctx.path === '/oauth2/authorize',
        handler: createAuthMiddleware(async (ctx) => {
          const from = ctx.method === 'POST' ? 'body' : 'query';
          const asked = (ctx[from] ?? {}) as Record<string, unknown>;
          return {
            context: {
              [from]: { ...asked, prompt: alwaysAsking(asked.prompt) },
            },
          };
        }),
      },
    ],
  },
});
