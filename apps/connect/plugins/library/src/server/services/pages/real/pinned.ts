import { request as httpRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';
import { Readable, type Transform } from 'node:stream';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import type { Address } from './address.ts';

export type Fetch = (
  url: string,
  init: RequestInit,
  at: Address,
) => Promise<Response>;

const UNPACKED: Readonly<Record<string, () => Transform>> = {
  gzip: createGunzip,
  'x-gzip': createGunzip,
  deflate: createInflate,
  br: createBrotliDecompress,
};

const BODILESS = new Set([204, 205, 304]);

const pinnedTo =
  ({ address, family }: Address): LookupFunction =>
  (_host, options, done) =>
    options.all === true
      ? (done as (error: null, found: ReadonlyArray<Address>) => void)(null, [
          { address, family },
        ])
      : done(null, address, family);

const responseOf = (answer: IncomingMessage) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(answer.headers))
    for (const each of [value ?? []].flat()) headers.append(name, each);
  const encoding = (answer.headers['content-encoding'] ?? '').toLowerCase();
  const unpack = Object.hasOwn(UNPACKED, encoding)
    ? UNPACKED[encoding]!()
    : undefined;
  if (unpack !== undefined) {
    headers.delete('content-encoding');
    headers.delete('content-length');
  }
  const status = answer.statusCode ?? 502;
  const body = unpack === undefined ? answer : answer.pipe(unpack);
  return new Response(
    BODILESS.has(status)
      ? null
      : (Readable.toWeb(body) as ReadableStream<Uint8Array>),
    { status, headers },
  );
};

export const pinnedFetch: Fetch = (link, init, at) =>
  new Promise((resolve, reject) => {
    const url = new URL(link);
    const ask = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const asked = ask(
      url,
      {
        method: 'GET',
        headers: {
          ...Object.fromEntries(new Headers(init.headers)),
          'accept-encoding': 'gzip, deflate, br',
        },
        lookup: pinnedTo(at),
        ...(init.signal ? { signal: init.signal } : {}),
      },
      (answer) => {
        try {
          resolve(responseOf(answer));
        } catch (error) {
          answer.destroy();
          reject(error);
        }
      },
    );
    asked.on('error', reject);
    asked.end();
  });
