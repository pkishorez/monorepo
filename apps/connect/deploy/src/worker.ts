import { pwaVersion } from '@kestack/web-platform/pwa';
import start from 'virtual:kabuki-start/worker';
import hubFiles from 'virtual:connect/hub-files';
import releases from 'virtual:connect/releases';
import { serve } from '@kestack/connect-cloud/server';

interface Env {
  readonly AUTH_URL: string;
  readonly AUTH?: Fetcher;
  readonly ALLOWED_ORIGINS: string;
  readonly HOST_STAGE?: string;
  readonly MIN_CLI?: string;
  readonly DB: D1Database;
  readonly LINK_KEY: string;
  readonly COMMIT?: string;
  readonly DEPLOYED_AT?: string;
  readonly ASSETS?: Fetcher;
}

const VERSION_PATH = '/rpc/version';

let served: ReturnType<typeof serve> | undefined;

const make = (env: Env) => {
  if (!env.AUTH_URL || !env.ALLOWED_ORIGINS || !env.LINK_KEY)
    throw new Error('Cloud needs AUTH_URL, ALLOWED_ORIGINS and LINK_KEY');
  return serve({
    auth: { url: env.AUTH_URL, service: env.AUTH },
    origins: env.ALLOWED_ORIGINS.split(','),
    database: env.DB,
    linkKey: env.LINK_KEY,
    stage: env.HOST_STAGE || null,
    ...(env.MIN_CLI ? { minCli: env.MIN_CLI } : {}),
    releases,
    hub: {
      files: hubFiles,
      file: async (path, request) => {
        const answer = await env.ASSETS?.fetch(
          new Request(new URL(`/${path}`, request.url), {
            method: request.method,
          }),
        );
        return answer?.ok ? new Response(answer.body, answer) : null;
      },
    },
  });
};

export default {
  fetch: (request: Request, env: Env) => {
    if (new URL(request.url).pathname === VERSION_PATH)
      return Response.json({
        build: pwaVersion().buildId,
        commit: env.COMMIT ?? null,
        deployedAt: env.DEPLOYED_AT ?? null,
      });
    return (served ??= make(env))(request, (hub) => start.fetch(hub, env));
  },
};
