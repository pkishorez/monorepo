import { Effect } from 'effect';
import {
  HttpMiddleware,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { FILES_PREFIX } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { ShownFiles } from '../../services/shown-files/contract/index.ts';
import type { ShownFile } from '../../services/shown-files/contract/index.ts';
import { rangeAsked } from './range-asked.ts';

const SAFE = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers':
    'Accept-Ranges, Content-Disposition, Content-Length, Content-Range, ETag',
  'cache-control': 'private, no-cache',
  'content-security-policy': "sandbox; default-src 'none'; media-src 'self'",
  'cross-origin-resource-policy': 'cross-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

const notThere = HttpServerResponse.empty({ status: 404, headers: SAFE });

const encoded = (name: string) =>
  encodeURIComponent(name.toWellFormed()).replace(
    /[!'()*]/g,
    (one) => `%${one.charCodeAt(0).toString(16).toUpperCase()}`,
  );

const contentType = ({ isInline, mediaType }: ShownFile) => {
  if (!isInline) return 'application/octet-stream';
  return mediaType === 'text/plain' ? 'text/plain; charset=utf-8' : mediaType;
};

const answerWith = (
  file: ShownFile,
  { headers }: HttpServerRequest.HttpServerRequest,
) => {
  const about = {
    ...SAFE,
    etag: file.tag,
    'accept-ranges': 'bytes',
    'content-disposition': `${file.isInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encoded(file.name)}`,
  };
  if (headers['if-none-match'] === file.tag)
    return HttpServerResponse.empty({ status: 304, headers: about });
  const isSame = [undefined, file.tag].includes(headers['if-range']);
  const range = rangeAsked(isSame ? headers['range'] : undefined, file.bytes);
  if (range === 'outside')
    return HttpServerResponse.empty({
      status: 416,
      headers: { ...about, 'content-range': `bytes */${file.bytes}` },
    });
  const { at, bytes } = range === 'all' ? { at: 0, bytes: file.bytes } : range;
  return HttpServerResponse.stream(file.read({ at, bytes }), {
    status: range === 'all' ? 200 : 206,
    headers: {
      ...about,
      ...(range === 'all'
        ? {}
        : { 'content-range': `bytes ${at}-${at + bytes - 1}/${file.bytes}` }),
    },
    contentType: contentType(file),
    contentLength: bytes,
  });
};

export const filesForConnectUi = HttpRouter.add(
  'GET',
  `${FILES_PREFIX}/*`,
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const { open } = yield* ShownFiles;
    const file = yield* open(request.url.slice(FILES_PREFIX.length + 1));
    return file === null ? notThere : answerWith(file, request);
  }).pipe(HttpMiddleware.withLoggerDisabled),
);
