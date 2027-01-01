import { statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { Effect } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { NOTED_FLOWS_FILE } from '@kestack/devtools-kabuki/devtools';
import { FlowSites } from '../../../services/flow-sites/contract/index.js';
import type {
  FlowSite,
  FlowSitesCalls,
} from '../../../services/flow-sites/contract/index.js';
import { FLOWS_PATH } from '../contract/index.js';
import { listPage } from './page.js';

const FRESH = { 'cache-control': 'no-store' };

const NOT_THERE = HttpServerResponse.text('There is nothing here.', {
  status: 404,
});

const decoded = (pathname: string) => {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return null;
  }
};

const isFile = (file: string) =>
  statSync(file, { throwIfNoEntry: false })?.isFile() === true;

const fileIn = ({ files }: FlowSite, rest: string) => {
  const asked = normalize(join(files, rest));
  if (!asked.startsWith(`${files}${sep}`)) return join(files, 'index.html');
  if (isFile(asked)) return asked;
  return extname(asked) === '' ? join(files, 'index.html') : null;
};

const served = (sites: FlowSitesCalls) =>
  Effect.gen(function* () {
    const { url } = yield* HttpServerRequest.HttpServerRequest;
    const pathname = decoded(url.split('?', 1)[0] ?? '/');
    if (pathname === null) return NOT_THERE;
    const built = yield* sites.list;
    if (`${pathname}/`.startsWith(`${FLOWS_PATH}//`) || pathname === FLOWS_PATH)
      return HttpServerResponse.html(listPage(built));
    const site = built.find(({ path }) => `${pathname}/`.startsWith(path));
    if (site === undefined) return NOT_THERE;
    if (!pathname.startsWith(site.path))
      return HttpServerResponse.redirect(site.path);
    const rest = pathname.slice(site.path.length);
    if (rest === NOTED_FLOWS_FILE)
      return HttpServerResponse.jsonUnsafe(yield* sites.noted(site), {
        headers: FRESH,
      });
    const file = fileIn(site, rest);
    return file === null
      ? NOT_THERE
      : yield* HttpServerResponse.file(file, {
          headers: rest.startsWith('assets/')
            ? { 'cache-control': 'public, max-age=31536000, immutable' }
            : FRESH,
        });
  }).pipe(Effect.catchTag('PlatformError', () => Effect.succeed(NOT_THERE)));

export const flowRoutes = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const answer = served(yield* FlowSites);
    yield* router.add('GET', FLOWS_PATH, answer);
    yield* router.add('GET', `${FLOWS_PATH}/*`, answer);
  }),
);
