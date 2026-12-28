import { me } from './me/me.server.ts';

interface Env {
  readonly AUTH_URL: string;
  readonly SITE_URL: string;
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> =>
    me({
      authUrl: env.AUTH_URL,
      siteUrl: env.SITE_URL,
      origin: new URL(request.url).origin,
    })(request),
};
