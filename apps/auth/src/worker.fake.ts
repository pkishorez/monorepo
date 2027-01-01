import { d1, makeAuthWorker } from '@kestack/auth-toolkit/worker';
import type { AuthWorker } from '@kestack/auth-toolkit/worker';
// oxlint-disable-next-line no-restricted-imports -- Only the `fake` Stage runs this file, and it never deploys.
import { fakeGoogle } from '@kestack/auth-toolkit/worker/fake-google';
import { assets } from '@kestack/auth-toolkit/worker/pages';
import type { FakeWorkerEnv } from '../alchemy.run.ts';
import { appsAndBrand } from './config.ts';

let workerCache: {
  readonly env: FakeWorkerEnv;
  readonly worker: AuthWorker;
} | null = null;

const workerFor = (env: FakeWorkerEnv): AuthWorker => {
  if (
    workerCache !== null &&
    workerCache.env.DB === env.DB &&
    workerCache.env.AUTH_URL === env.AUTH_URL &&
    workerCache.env.AUTH_SECRET === env.AUTH_SECRET &&
    workerCache.env.COOKIE_DOMAIN === env.COOKIE_DOMAIN &&
    workerCache.env.CONNECT_API === env.CONNECT_API
  )
    return workerCache.worker;
  const worker = makeAuthWorker(
    {
      ...appsAndBrand,
      url: env.AUTH_URL,
      secret: env.AUTH_SECRET,
      database: d1(env.DB),
      signIn: { google: fakeGoogle() },
      cookieDomain: env.COOKIE_DOMAIN,
      thirdPartyApis: [env.CONNECT_API],
    },
    { assets },
  );
  workerCache = { env, worker };
  return worker;
};

export default {
  fetch(request: Request, env: FakeWorkerEnv) {
    return workerFor(env).handler(request);
  },
};
