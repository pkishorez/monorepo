import { Effect } from 'effect';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { UI_PREFIX } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../actor-server/index.ts';
import { AppFiles } from '../../services/app-files/contract/index.ts';
import { LocalApps } from '../../services/local-apps/contract/index.ts';

export { filesForConnectUi } from './files.ts';

const splitFile = (url: string) => {
  const [, id = '', uiSha256 = ''] =
    /^\/local-apps\/([^/?#]+)\/([0-9a-f]+)\.mjs$/.exec(url) ?? [];
  return { id, uiSha256 };
};

const notThere = HttpServerResponse.text('No such build here', { status: 404 });

export const uiOfLocalApps = (server: LiveInstance<typeof Server>) =>
  HttpRouter.add(
    'GET',
    `${UI_PREFIX}/*`,
    Effect.gen(function* () {
      const { url } = yield* HttpServerRequest.HttpServerRequest;
      const { id, uiSha256 } = splitFile(url);
      const current = server.children.apps?.child('localApps', id)?.model.builds
        .current;
      if (current === undefined || current === null) return notThere;
      if (current.uiSha256 !== uiSha256) return notThere;
      const file = yield* (yield* AppFiles).install({
        id,
        server: { url: null, sha256: current.serverSha256 },
      });
      return HttpServerResponse.text(yield* (yield* LocalApps).ui(file), {
        contentType: 'text/javascript; charset=utf-8',
        headers: {
          'access-control-allow-origin': '*',
          'cache-control': 'no-store',
        },
      });
    }).pipe(
      Effect.catch(() => Effect.succeed(notThere)),
      HttpMiddleware.withLoggerDisabled,
    ),
  );
