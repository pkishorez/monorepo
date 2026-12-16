import { Schema } from 'effect';
import { pwaVersion } from '@kestack/kabuki/pwa';
import { CliReleaseJson } from '@kestack/connect-cloud-contract/releases';
import hubFiles from 'virtual:connect/hub-files';
import releases from 'virtual:connect/releases';
import { serve } from '@kestack/connect-cloud/server';
import { hubOver } from './hub.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly AUTH?: Fetcher;
  readonly MIN_CLI?: string;
  readonly NEWEST_CLI?: string;
  readonly CLI_RELEASE?: string;
  readonly DB: D1Database;
  readonly LINK_KEY: string;
  readonly COMMIT?: string;
  readonly DEPLOYED_AT?: string;
  readonly ASSETS?: Fetcher;
}

const VERSION_PATH = '/rpc/version';

let served: ReturnType<typeof serve> | undefined;

const make = (env: Env) => {
  if (!env.AUTH_URL || !env.LINK_KEY)
    throw new Error('Cloud needs AUTH_URL and LINK_KEY');
  return serve({
    auth: { url: env.AUTH_URL, service: env.AUTH },
    database: env.DB,
    linkKey: env.LINK_KEY,
    ...(env.MIN_CLI ? { minCli: env.MIN_CLI } : {}),
    ...(env.NEWEST_CLI ? { newestCli: env.NEWEST_CLI } : {}),
    ...(env.CLI_RELEASE
      ? {
          cliRelease: Schema.decodeUnknownSync(CliReleaseJson)(env.CLI_RELEASE),
        }
      : {}),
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
    return (served ??= make(env))(request, hubOver(env.ASSETS));
  },
};
