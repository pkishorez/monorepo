import { Effect, Schema } from 'effect';
import { Release } from '../release/index.ts';

const LATEST = 'latest.json';

const Latest = Schema.fromJsonString(Schema.Struct({ release: Schema.String }));

const ReleaseFile = Schema.fromJsonString(Release);

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  json: 'application/json',
  mjs: 'text/javascript',
};

const NAMED_BY_CONTENT =
  /^(files\/[0-9a-f]{64}\.mjs|releases\/[0-9a-f]{64}\.json)$/;

export const fileKey = (sha256: string) => `files/${sha256}.mjs`;

const releaseKey = (hash: string) => `releases/${hash}.json`;

export const isNamedByContent = (key: string) => NAMED_BY_CONTENT.test(key);

export const isPublic = (key: string) =>
  key === LATEST || isNamedByContent(key);

export const contentType = (key: string) =>
  CONTENT_TYPES[key.slice(key.lastIndexOf('.') + 1)] ??
  'application/octet-stream';

const fromBucket = <A>(work: () => Promise<A>) =>
  Effect.orDie(Effect.tryPromise(work));

const readText = (bucket: Bucket, key: string) =>
  fromBucket(async () => (await bucket.get(key))?.text() ?? null);

export const readLatest = (bucket: Bucket) =>
  Effect.gen(function* () {
    const text = yield* readText(bucket, LATEST);
    if (text === null) return null;
    const { release } = yield* Effect.orDie(
      Schema.decodeUnknownEffect(Latest)(text),
    );
    return release;
  });

export const readRelease = (bucket: Bucket, hash: string) =>
  Effect.gen(function* () {
    const text = yield* readText(bucket, releaseKey(hash));
    return text === null
      ? null
      : yield* Effect.orDie(Schema.decodeUnknownEffect(ReleaseFile)(text));
  });

export const readReleasedAt = (
  bucket: Bucket,
  { server, ui }: { readonly server: string; readonly ui: string },
) =>
  Effect.tryPromise(() =>
    Promise.all([server, ui].map((sha256) => bucket.head(fileKey(sha256)))),
  ).pipe(
    Effect.map((files) => {
      const days = files.flatMap((file) => file?.uploaded ?? []);
      return days.length < files.length
        ? null
        : new Date(Math.max(...days.map(Number))).toISOString();
    }),
    Effect.catch((error) =>
      Effect.as(
        Effect.logWarning('Could not read when it was released', error),
        null,
      ),
    ),
  );

const putFile = (bucket: WritableBucket, key: string, text: string) =>
  fromBucket(() =>
    bucket.put(key, text, { httpMetadata: { contentType: contentType(key) } }),
  );

const putNewFile = (bucket: WritableBucket, key: string, text: string) =>
  Effect.gen(function* () {
    const isThere = (yield* fromBucket(() => bucket.get(key))) !== null;
    if (!isThere) yield* putFile(bucket, key, text);
  });

export const writeFiles = (
  bucket: WritableBucket,
  files: { readonly [sha256: string]: string },
) =>
  Effect.forEach(
    Object.entries(files),
    ([sha256, text]) => putNewFile(bucket, fileKey(sha256), text),
    { concurrency: 4, discard: true },
  );

export const writeRelease = (
  bucket: WritableBucket,
  { hash, text }: { readonly hash: string; readonly text: string },
) => putNewFile(bucket, releaseKey(hash), text);

export const writeLatest = (bucket: WritableBucket, hash: string) =>
  putFile(bucket, LATEST, Schema.encodeSync(Latest)({ release: hash }));

export interface Bucket {
  readonly get: (key: string) => Promise<StoredFile | null>;
  readonly head: (key: string) => Promise<Pick<StoredFile, 'uploaded'> | null>;
}

export interface StoredFile {
  readonly body: ReadableStream;
  readonly text: () => Promise<string>;
  readonly uploaded: Date | null;
}

export interface WritableBucket {
  readonly get: (key: string) => Promise<Pick<StoredFile, 'text'> | null>;
  readonly put: (
    key: string,
    text: string,
    options: { readonly httpMetadata: { readonly contentType: string } },
  ) => Promise<unknown>;
}
