import { Effect, Stream } from 'effect';
import {
  type FetchAsked,
  type FetchPart,
  HostRefused,
  isDoorPath,
} from '@kestack/connect-protocol/frame';

const NOT_SENT = new Set([
  'authorization',
  'connection',
  'content-length',
  'cookie',
  'host',
  'origin',
  'referer',
]);

const refused = (why: string) => new HostRefused({ why });

const headersOf = (asked: FetchAsked, token: string) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(asked.headers))
    if (!NOT_SENT.has(name.toLowerCase())) headers.set(name, value);
  headers.set('authorization', `Bearer ${token}`);
  return headers;
};

const sent = (asked: FetchAsked, token: string, signal: AbortSignal) => ({
  method: asked.method,
  headers: headersOf(asked, token),
  cache: 'no-store' as const,
  credentials: 'omit' as const,
  signal,
  ...(asked.body === undefined ? {} : { body: new Uint8Array(asked.body) }),
});

const partsOf = (response: Response): Stream.Stream<FetchPart, HostRefused> => {
  const head: FetchPart = {
    _tag: 'Head',
    status: response.status,
    headers: Object.fromEntries(response.headers),
  };
  const { body } = response;
  return Stream.concat(
    Stream.make(head),
    body === null
      ? Stream.empty
      : Stream.fromReadableStream({
          evaluate: () => body,
          onError: () => refused('The door’s answer was cut off.'),
        }).pipe(
          Stream.map((chunk): FetchPart => ({
            _tag: 'Bytes',
            bytes: new Uint8Array(chunk),
          })),
        ),
  );
};

export const relayOver =
  (fetch: typeof globalThis.fetch) =>
  (
    door: string,
    token: string,
    asked: FetchAsked,
  ): Stream.Stream<FetchPart, HostRefused> =>
    isDoorPath(asked.path)
      ? Stream.unwrap(
          Effect.tryPromise({
            try: (signal) =>
              fetch(`${door}${asked.path}`, sent(asked, token, signal)),
            catch: () => refused('The page’s door did not answer.'),
          }).pipe(
            Effect.flatMap((response) =>
              response.status < 200 || response.status > 599
                ? Effect.fail(
                    refused('The door answered what a page can’t read.'),
                  )
                : Effect.succeed(partsOf(response)),
            ),
          ),
        )
      : Stream.fail(refused('A page may only call its own door.'));
