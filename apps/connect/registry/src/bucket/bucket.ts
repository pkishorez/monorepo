import { Data, Effect } from 'effect';

export class BucketFailed extends Data.TaggedError('BucketFailed')<{
  readonly key: string;
  readonly message: string;
}> {}

export interface BucketObject<R = never> {
  readonly size: number;
  readonly body: () => ReadableStream;
  readonly bytes: () => Effect.Effect<Uint8Array, BucketFailed, R>;
}

export interface BucketPage {
  readonly keys: ReadonlyArray<string>;
  readonly cursor: string | null;
}

export interface Bucket<R = never> {
  readonly get: (
    key: string,
  ) => Effect.Effect<BucketObject<R> | null, BucketFailed, R>;
  readonly head: (key: string) => Effect.Effect<boolean, BucketFailed, R>;
  readonly put: (
    key: string,
    bytes: Uint8Array,
    meta: { readonly contentType: string; readonly cacheControl: string },
  ) => Effect.Effect<void, BucketFailed, R>;
  readonly list: (
    prefix: string,
    cursor: string | null,
  ) => Effect.Effect<BucketPage, BucketFailed, R>;
  readonly delete: (
    keys: ReadonlyArray<string>,
  ) => Effect.Effect<void, BucketFailed, R>;
}

export interface R2Like {
  get(key: string): Promise<{
    readonly size: number;
    readonly body: ReadableStream;
    arrayBuffer(): Promise<ArrayBuffer>;
  } | null>;
  head(key: string): Promise<object | null>;
  put(
    key: string,
    value: Uint8Array,
    options: {
      httpMetadata: { contentType: string; cacheControl: string };
    },
  ): Promise<unknown>;
  list(options: { prefix: string; cursor?: string }): Promise<{
    readonly objects: ReadonlyArray<{ readonly key: string }>;
    readonly truncated: boolean;
    readonly cursor?: string;
  }>;
  delete(keys: Array<string>): Promise<void>;
}

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

const call = <A>(key: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new BucketFailed({ key, message: messageOf(cause) }),
  });

export const fromR2 = (r2: R2Like): Bucket => ({
  get: (key) =>
    Effect.map(
      call(key, () => r2.get(key)),
      (found) =>
        found === null
          ? null
          : {
              size: found.size,
              body: () => found.body,
              bytes: () =>
                Effect.map(
                  call(key, () => found.arrayBuffer()),
                  (buffer) => new Uint8Array(buffer),
                ),
            },
    ),
  head: (key) =>
    Effect.map(
      call(key, () => r2.head(key)),
      (found) => found !== null,
    ),
  put: (key, bytes, meta) =>
    Effect.asVoid(
      call(key, () => r2.put(key, bytes, { httpMetadata: { ...meta } })),
    ),
  list: (prefix, cursor) =>
    Effect.map(
      call(prefix, () =>
        r2.list(cursor === null ? { prefix } : { prefix, cursor }),
      ),
      (page) => ({
        keys: page.objects.map((object) => object.key),
        cursor:
          page.truncated && page.cursor !== undefined ? page.cursor : null,
      }),
    ),
  delete: (keys) =>
    keys.length === 0
      ? Effect.void
      : call(keys[0]!, () => r2.delete([...keys])),
});

interface Stored {
  readonly bytes: Uint8Array;
  readonly contentType: string;
  readonly cacheControl: string;
}

export const memoryBucket = (
  options: { readonly page?: number } = {},
): Bucket & { readonly entries: Map<string, Stored> } => {
  const page = options.page ?? 1000;
  const entries = new Map<string, Stored>();
  return {
    entries,
    get: (key) =>
      Effect.sync(() => {
        const found = entries.get(key);
        if (found === undefined) return null;
        return {
          size: found.bytes.byteLength,
          body: () => new Blob([new Uint8Array(found.bytes)]).stream(),
          bytes: () => Effect.succeed(new Uint8Array(found.bytes)),
        };
      }),
    head: (key) => Effect.sync(() => entries.has(key)),
    put: (key, bytes, meta) =>
      Effect.sync(() => {
        entries.set(key, { bytes: new Uint8Array(bytes), ...meta });
      }),
    list: (prefix, cursor) =>
      Effect.sync(() => {
        const keys = [...entries.keys()]
          .filter((key) => key.startsWith(prefix))
          .sort();
        const from = cursor === null ? 0 : Number(cursor);
        const next = from + page;
        return {
          keys: keys.slice(from, next),
          cursor: next < keys.length ? String(next) : null,
        };
      }),
    delete: (keys) =>
      Effect.sync(() => {
        for (const key of keys) entries.delete(key);
      }),
  };
};
