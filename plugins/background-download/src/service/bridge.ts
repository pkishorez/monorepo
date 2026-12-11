import { platform as here, type Platform } from '@kestack/web-platform/plugins';
import { Effect, Option, Queue, Stream } from 'effect';
import {
  type BackgroundDownloadPlugin,
  type Download,
  type StartRequest,
} from '../contract/index.ts';
import { fromBase64 } from '../shared/index.ts';
import { type DownloadError, toDownloadError } from './error.ts';
import { type DownloadSupport, supportOf } from './support.ts';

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

/** Bytes per `read` call: base64 makes each answer a third bigger on the bridge. */
export const CHUNK = 2 * 1024 * 1024;

/**
 * Reads the whole file through `read`, chunk by chunk, into one Blob. All of
 * it lands in memory, so this suits files of tens of megabytes, not films.
 */
const readAll = (
  plugin: BackgroundDownloadPlugin,
  id: string,
  type: string,
): Effect.Effect<Blob, DownloadError> =>
  Effect.gen(function* () {
    const parts: Uint8Array<ArrayBuffer>[] = [];
    let offset = 0;
    for (;;) {
      const chunk = yield* attempt(() =>
        plugin.read({ id, offset, length: CHUNK }),
      );
      const bytes = fromBase64(chunk.data);
      parts.push(bytes);
      offset += bytes.length;
      // An empty chunk ends it too, so a wrong `eof` cannot loop forever.
      if (chunk.eof || bytes.length === 0) return new Blob(parts, { type });
    }
  });

/** The service's members over any raw plugin (web, native, or a test fake), on `on`. */
export const bridge = (
  plugin: BackgroundDownloadPlugin,
  on: Platform = here(),
) => {
  /** Blob URLs `src` built from `read`, revoked when replaced or removed, as the web page does. */
  const urls = new Map<string, string>();
  const revoke = (id: string) => {
    const url = urls.get(id);
    if (url !== undefined) URL.revokeObjectURL(url);
    urls.delete(id);
  };
  return {
    support: attempt(() => plugin.support()).pipe(
      Effect.map(({ background }) => background),
      Effect.orElseSucceed(() => false),
      Effect.map((background): DownloadSupport => supportOf(background, on)),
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
      Effect.sync(() => revoke(id)).pipe(
        Effect.andThen(attempt(() => plugin.remove({ id }))),
        Effect.orDie,
      ),

    /** The plugin's URL, or, when it has none the page can load, a blob URL of the file read through `read`. */
    src: (id: string): Effect.Effect<string, DownloadError> =>
      attempt(() => plugin.src({ id })).pipe(
        Effect.flatMap(({ url, type }) =>
          url !== null
            ? Effect.succeed(url)
            : readAll(plugin, id, type ?? 'application/octet-stream').pipe(
                Effect.map((blob) => {
                  revoke(id);
                  const made = URL.createObjectURL(blob);
                  urls.set(id, made);
                  return made;
                }),
              ),
        ),
      ),

    /** Up to `length` bytes of a `done` download's file from `offset`; `eof` when none follow. */
    read: (
      id: string,
      offset: number,
      length: number,
    ): Effect.Effect<
      { readonly bytes: Uint8Array<ArrayBuffer>; readonly eof: boolean },
      DownloadError
    > =>
      attempt(() => plugin.read({ id, offset, length })).pipe(
        Effect.map(({ data, eof }) => ({ bytes: fromBase64(data), eof })),
      ),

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
  };
};
