import { Effect, Option, Schema } from 'effect';
import { type BuildId, precacheCacheName } from '../../contract/build/index.js';
import {
  attempt,
  fetchNetwork,
  GlobalScope,
  openCache,
} from '../global-scope/index.js';
import { downloadPage } from './download.js';

const PAGES_URL = '/_kabuki/pages';
export const SHELL_URL = '/_kabuki/shell';

const Pages = Schema.Struct({
  build: Schema.optional(Schema.String),
  shell: Schema.Literal(SHELL_URL),
});

const decode = Schema.decodeUnknownOption(Pages);

export const installShell = (
  buildId: BuildId,
): Effect.Effect<void, Error, GlobalScope> =>
  Effect.gen(function* () {
    const scope = yield* GlobalScope;
    const response = yield* fetchNetwork(PAGES_URL, { cache: 'reload' });
    if (response.status >= 500) {
      return yield* Effect.fail(
        new Error(`Install failed: ${PAGES_URL} (${response.status})`),
      );
    }
    if (!response.ok) return;
    const body = yield* attempt(() => response.text());
    const pages = Option.liftThrowable(JSON.parse)(body).pipe(
      Option.flatMap(decode),
    );
    if (Option.isNone(pages)) return;
    const cache = yield* openCache(precacheCacheName(buildId));
    yield* downloadPage(
      cache,
      new URL(SHELL_URL, scope.origin).href,
      pages.value.build,
    );
  });
