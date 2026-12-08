import { Effect, Option, Queue, Stream } from 'effect';
import type {
  BackgroundDownloadPlugin,
  Download,
  StartRequest,
  Support,
} from '../plugin/index.ts';
import { type DownloadError, toDownloadError } from './error.ts';

/** Copies only the contract's fields, so the service hands out exactly a `Download`. */
const toDownload = (raw: Download): Download => ({
  id: raw.id,
  url: raw.url,
  title: raw.title,
  state: raw.state,
  received: raw.received,
  total: raw.total ?? null,
  error: raw.error ?? null,
});

const attempt = <A>(call: () => Promise<A>): Effect.Effect<A, DownloadError> =>
  Effect.tryPromise({ try: call, catch: toDownloadError });

/** The service's members over any raw plugin: web, native, or a test fake. */
export const bridge = (plugin: BackgroundDownloadPlugin) => ({
  support: attempt(() => plugin.support()).pipe(
    Effect.map((support): Support => ({ background: support.background })),
    Effect.orElseSucceed((): Support => ({ background: false })),
  ),

  start: (request: StartRequest): Effect.Effect<Download, DownloadError> =>
    attempt(() => plugin.start(request)).pipe(Effect.map(toDownload)),

  get: (id: string): Effect.Effect<Option.Option<Download>> =>
    attempt(() => plugin.get({ id })).pipe(
      Effect.map(({ download }) =>
        Option.map(Option.fromNullishOr(download), toDownload),
      ),
      Effect.orDie,
    ),

  list: attempt(() => plugin.list()).pipe(
    Effect.map(({ downloads }): ReadonlyArray<Download> =>
      downloads.map(toDownload),
    ),
    Effect.orDie,
  ),

  cancel: (id: string): Effect.Effect<void, DownloadError> =>
    attempt(() => plugin.cancel({ id })),

  remove: (id: string): Effect.Effect<void> =>
    attempt(() => plugin.remove({ id })).pipe(Effect.orDie),

  src: (id: string): Effect.Effect<string, DownloadError> =>
    attempt(() => plugin.src({ id })).pipe(Effect.map(({ url }) => url)),

  /** One plugin listener per run of the stream, removed when the stream ends. */
  changes: Stream.callback<Download>((queue) =>
    Effect.acquireRelease(
      Effect.promise(() =>
        plugin.addListener('change', (download) => {
          Queue.offerUnsafe(queue, toDownload(download));
        }),
      ),
      (handle) => Effect.promise(() => handle.remove()),
    ),
  ),
});
