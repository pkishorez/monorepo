import start from 'virtual:kabuki-start/worker';
import { serve } from './worker/index.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly ALLOWED_ORIGINS: string;
  readonly HOST_STAGE?: string;
  readonly MIN_CLI?: string;
  readonly DB: D1Database;
  readonly COMMIT?: string;
  readonly DEPLOYED_AT?: string;
}

const VERSION_PATH = '/rpc/version';

let served: ReturnType<typeof serve> | undefined;

const make = (env: Env) => {
  if (!env.AUTH_URL || !env.ALLOWED_ORIGINS)
    throw new Error('Cloud needs AUTH_URL and ALLOWED_ORIGINS');
  return serve({
    auth: { url: env.AUTH_URL },
    origins: env.ALLOWED_ORIGINS.split(','),
    database: env.DB,
    stage: env.HOST_STAGE || null,
    ...(env.MIN_CLI ? { minCli: env.MIN_CLI } : {}),
  });
};

export default {
  fetch: (request: Request, env: Env) => {
    if (new URL(request.url).pathname === VERSION_PATH)
      return Response.json({
        commit: env.COMMIT ?? null,
        deployedAt: env.DEPLOYED_AT ?? null,
      });
    return (served ??= make(env))(request, (hub) => start.fetch(hub, env));
  },
};
