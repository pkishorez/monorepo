import { Effect, Stream } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../../services/browsers/contract/index.js';
import type { BrowsersCalls } from '../../../services/browsers/contract/index.js';
import { BROWSERS_PATH } from '../contract/index.js';

const BOUNDARY = 'picture';

const text = new TextEncoder();

const HEAD = `--${BOUNDARY}\r\nContent-Type: image/jpeg\r\n\r\n`;

const START = text.encode(HEAD);

const END = text.encode(`\r\n${HEAD}`);

const withNextHead = (picture: Uint8Array) => {
  const all = new Uint8Array(picture.length + END.length);
  all.set(picture);
  all.set(END, picture.length);
  return all;
};

const refused = ({ message }: { readonly message: string }) =>
  Effect.succeed(HttpServerResponse.text(message, { status: 404 }));

const pageAsked = (browsers: BrowsersCalls) =>
  Effect.gen(function* () {
    const { headers } = yield* HttpServerRequest.HttpServerRequest;
    const { id = '' } = yield* HttpRouter.params;
    return headers['sec-fetch-site'] === 'cross-site'
      ? yield* new InstanceRefused({ message: 'Only DevTools shows this.' })
      : yield* browsers.page(id);
  });

export const browserRoutes = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const browsers = yield* Browsers;
    yield* router.add(
      'GET',
      `${BROWSERS_PATH}/:id/picture`,
      Effect.map(pageAsked(browsers), ({ pictures, ended }) =>
        HttpServerResponse.stream(
          Stream.make(START).pipe(
            Stream.concat(Stream.map(pictures, withNextHead)),
            Stream.interruptWhen(ended),
          ),
          {
            contentType: `multipart/x-mixed-replace; boundary=${BOUNDARY}`,
            headers: { 'cache-control': 'no-store' },
          },
        ),
      ).pipe(Effect.catchTag('InstanceRefused', refused)),
    );
    yield* router.add(
      'GET',
      `${BROWSERS_PATH}/:id/inspector`,
      Effect.map(
        Effect.flatMap(pageAsked(browsers), ({ inspector }) => inspector),
        (url) => HttpServerResponse.redirect(url),
      ).pipe(Effect.catch(refused)),
    );
  }),
);
