import { authWorker, d1 } from '@kestack/auth-toolkit/worker';
import type { WorkerEnv } from '../alchemy.run.ts';

/**
 * Who may sign in comes from the `ADMIT` secret, never from this public
 * repo: comma-separated, an email or `@domain` for everyone at it.
 */
const admitted = (list: string) => {
  const entries = list
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== '');
  const emails = new Set(entries.filter((entry) => !entry.startsWith('@')));
  const domains = entries.filter((entry) => entry.startsWith('@'));
  return ({ email }: { readonly email: string }) => {
    const normalized = email.trim().toLowerCase();
    return (
      emails.has(normalized) ||
      domains.some((domain) => normalized.endsWith(domain))
    );
  };
};

// The handler owns every path: Better Auth under /api/auth and the login and
// device pages.
export default {
  fetch(request: Request, env: WorkerEnv) {
    const { handler } = authWorker({
      url: env.AUTH_URL,
      secret: env.AUTH_SECRET,
      database: d1(env.DB),
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
      cookieDomain: env.COOKIE_DOMAIN,
      admit: admitted(env.ADMIT),
      dashApiKey: env.BETTER_AUTH_API_KEY,
      brand: {
        name: 'kishore-app',
        logo: 'https://kishore.app/web-app-manifest-192x192.png',
      },
    });

    return handler(request);
  },
};
