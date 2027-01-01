import { authWorker, d1 } from '@kestack/auth-toolkit/worker';
import type { WorkerEnv } from '../alchemy.run.ts';
import { appsAndBrand } from './config.ts';

export default {
  fetch(request: Request, env: WorkerEnv) {
    const { handler } = authWorker({
      ...appsAndBrand,
      url: env.AUTH_URL,
      secret: env.AUTH_SECRET,
      database: d1(env.DB),
      signIn: {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      },
      cookieDomain: env.COOKIE_DOMAIN,
      thirdPartyApis: [env.CONNECT_API],
      dashApiKey: env.BETTER_AUTH_API_KEY,
    });

    return handler(request);
  },
};
