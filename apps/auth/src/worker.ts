import { authWorker, d1 } from '@kestack/auth-toolkit/worker';
import type { WorkerEnv } from '../alchemy.run.ts';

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
      dashApiKey: env.BETTER_AUTH_API_KEY,
      nativeSchemes: ['app.kishore.hybrid', 'app.kishore.connect'],
      deviceOrigins: [
        'capacitor://kestack-page.invalid',
        'https://kestack-page.invalid',
        'app://app.kishore.hybrid',
      ],
      brand: {
        name: 'kishore-app',
        logo: 'https://kishore.app/web-app-manifest-192x192.png',
      },
    });

    return handler(request);
  },
};
