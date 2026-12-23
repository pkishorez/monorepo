import { Effect } from 'effect';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { Processes } from '@kestack/cli-platform';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../actor-server/index.ts';
import { Forwarding } from '../../services/forwarding/contract/index.ts';

export const PREFIX = '/apps';

const splitPath = (url: string) => {
  const found = /^\/apps\/([^/?#]+)(.*)$/.exec(url);
  if (found === null) return null;
  const [, id = '', rest = ''] = found;
  return { id, rest: rest.startsWith('/') ? rest : `/${rest}` };
};

const withoutLoggingKeys = HttpMiddleware.withLoggerDisabled;

export const forwardingForAppUi = (server: LiveInstance<typeof Server>) =>
  HttpRouter.add(
    '*',
    `${PREFIX}/*`,
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const asked = splitPath(request.url);
      const app =
        asked === null
          ? undefined
          : server.children.apps?.child('apps', asked.id);
      if (asked === null || app === undefined)
        return HttpServerResponse.text('No such App here', { status: 404 });
      if (app.state._tag !== 'Running')
        return HttpServerResponse.text(`${asked.id} is not running`, {
          status: 502,
        });
      const { host } = yield* Processes;
      return yield* (yield* Forwarding).forward(request, {
        host,
        port: app.state.port,
        path: asked.rest,
        prefix: `${PREFIX}/${asked.id}`,
      });
    }).pipe(withoutLoggingKeys),
  );
