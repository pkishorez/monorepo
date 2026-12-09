import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { backend } from '@kestack/web-platform/app/alchemy';
import { where } from './stage.ts';

/*
 * The Vault Worker, whose `main` holds each author's letters in a SQLite
 * Durable Object of their own, and every author's handle in one more, the
 * Directory. It is handed the Auth Worker to check
 * sessions with and the one origin it lets open the vault, the site's.
 * Under `alchemy dev` it listens on a fixed port, which `pnpm dev:real`
 * names to Portless as `vault-jic.kishore.computer`, so the session
 * cookie for `.kishore.computer` reaches it.
 */

export const VaultWorker = Cloudflare.Worker(
  'Vault',
  Effect.gen(function* () {
    const at = yield* where;
    const domain = at.domain('vault');
    return {
      main: './src/server/worker.server.ts',
      ...backend(at),
      compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
      ...(domain === undefined ? {} : { domain }),
      ...(at.dev ? { dev: { port: 4591, strictPort: true } } : {}),
      env: {
        AUTH_URL: at.auth,
        SITE_ORIGIN: at.url() ?? '',
        VAULT: Cloudflare.DurableObject('AuthorVault'),
        DIRECTORY: Cloudflare.DurableObject('Directory'),
      },
    };
  }),
);
