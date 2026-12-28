import { authWorker, d1 } from '@kestack/auth-toolkit/worker';
// oxlint-disable-next-line no-restricted-imports -- Only the `fake` Stage runs this file, and it never deploys.
import { fakeGoogle } from '@kestack/auth-toolkit/worker/fake-google';
import type { FakeWorkerEnv } from '../alchemy.run.ts';
import { appsAndBrand } from './config.ts';

export default {
  fetch(request: Request, env: FakeWorkerEnv) {
    const { handler } = authWorker({
      ...appsAndBrand,
      url: env.AUTH_URL,
      secret: env.AUTH_SECRET,
      database: d1(env.DB),
      signIn: { google: fakeGoogle() },
      cookieDomain: env.COOKIE_DOMAIN,
      sharedApis: [env.CONNECT_API],
    });

    return handler(request);
  },
};
