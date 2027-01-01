import { App, d1, makeAuthWorker } from '@kestack/auth-toolkit/worker';
// oxlint-disable-next-line no-restricted-imports -- The samples never deploy: their stack refuses to.
import { fakeGoogle } from '@kestack/auth-toolkit/worker/fake-google';
import { assets } from '@kestack/auth-toolkit/worker/pages';
import type { AuthEnv } from './alchemy.run.ts';

export default {
  fetch(request: Request, env: AuthEnv) {
    const { handler } = makeAuthWorker(
      {
        url: env.AUTH_URL,
        secret: env.AUTH_SECRET,
        database: d1(env.DB),
        cookieDomain: env.COOKIE_DOMAIN,
        brand: { name: 'Samples' },
        signIn: { google: fakeGoogle() },
        apps: { 'todos-cli': App.Cli({ name: 'Todos CLI' }) },
        thirdPartyApis: [env.TODOS_API, env.NOTES_API],
      },
      { assets },
    );
    return handler(request);
  },
};
