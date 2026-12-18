import { createHash } from 'node:crypto';

import { Effect } from 'effect';
import type { BrowserContext, Response as Loaded } from 'playwright-core';

const ASKED_AT_ONCE = 32;
const ANSWERS_WITHIN = '5 seconds';
const UNREAD = '';

const hashOf = (body: Uint8Array) =>
  createHash('sha256').update(body).digest('base64');

export const collectCode = (
  context: BrowserContext,
  code: Map<string, string>,
) => {
  const collect = async (response: Loaded) => {
    const url = response.url();
    const isFile =
      url.startsWith('http') && response.request().method() === 'GET';
    if (!isFile || code.has(url)) return;
    const { etag } = response.headers();
    code.set(url, etag ?? UNREAD);
    if (etag === undefined)
      code.set(url, await response.body().then(hashOf, () => UNREAD));
  };
  context.on('response', (response) => void collect(response));
};

const acceptOf = (tag: string) =>
  tag.endsWith('"') ? '*/*' : 'text/html, */*';

const isSame = async (url: string, tag: string, signal: AbortSignal) => {
  const response = await fetch(url, {
    headers: { accept: acceptOf(tag), 'if-none-match': tag },
    signal,
  });
  const body = new Uint8Array(await response.arrayBuffer());
  return (
    response.status === 304 ||
    (response.headers.get('etag') ?? hashOf(body)) === tag
  );
};

export const isServed = (
  code: ReadonlyMap<string, string>,
): Effect.Effect<boolean> =>
  Effect.forEach(
    code,
    ([url, tag]) =>
      Effect.tryPromise((signal) => isSame(url, tag, signal)).pipe(
        Effect.filterOrFail((same) => same),
      ),
    { concurrency: ASKED_AT_ONCE, discard: true },
  ).pipe(
    Effect.timeout(ANSWERS_WITHIN),
    Effect.match({ onFailure: () => false, onSuccess: () => true }),
  );
