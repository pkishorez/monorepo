import { authWorker, d1 } from '@kestack/auth-toolkit/worker';
import type { WorkerEnv } from '../alchemy.run.ts';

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
      dashApiKey: env.BETTER_AUTH_API_KEY,
      // The Hybrid and Connect apps sign their web views in through the
      // system's sheet.
      nativeSchemes: ['app.kishore.hybrid', 'app.kishore.connect'],
      // Connect serves its own pages in its app: a Device, by its token.
      deviceOrigins: ['capacitor://localhost', 'https://localhost'],
      brand: {
        name: 'kishore-app',
        logo: 'https://kishore.app/web-app-manifest-192x192.png',
      },
    });

    return handler(request);
  },
};
