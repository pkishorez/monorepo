import { Effect, Schema } from 'effect';
import {
  AppId,
  AppVersion,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';

const LIST = 'releases.json';

const Versions = Schema.Record(Schema.String, Schema.String);

const ConnectRelease = Schema.Struct({
  version: AppVersion,
  needsLauncher: Schema.String,
  provides: Versions,
  sha256: Schema.String,
});

const AppRelease = Schema.Struct({
  version: AppVersion,
  needs: Versions,
  sha256: Schema.Struct({
    'app.json': Schema.String,
    'server.mjs': Schema.String,
    'ui.mjs': Schema.String,
  }),
});

const ReleasedApp = Schema.Struct({
  id: AppId,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  versions: Schema.Array(AppRelease),
});

const ReleaseList = Schema.Struct({
  connect: Schema.Array(ConnectRelease),
  apps: Schema.Array(ReleasedApp),
});

const ReleaseListFile = Schema.fromJsonString(ReleaseList);

export const connectKey = ({
  version,
  sha256,
}: Pick<ConnectRelease, 'version' | 'sha256'>) =>
  `connect/${version}/${sha256}/connect-server.mjs`;

export const appKey = (id: string, version: string, file: AppFileName) =>
  `apps/${id}/${version}/${file}`;

const CONTENT_TYPES: Readonly<Record<string, string>> = {
  json: 'application/json',
  mjs: 'text/javascript',
};

export const contentType = (key: string) =>
  CONTENT_TYPES[key.slice(key.lastIndexOf('.') + 1)] ??
  'application/octet-stream';

const fromBucket = <A>(work: () => Promise<A>) =>
  Effect.orDie(Effect.tryPromise(work));

export const readReleases = (bucket: ReadableBucket) =>
  Effect.gen(function* () {
    const object = yield* fromBucket(() => bucket.get(LIST));
    if (object === null) return { connect: [], apps: [] };
    const text = yield* fromBucket(() => object.text());
    return yield* Effect.orDie(
      Schema.decodeUnknownEffect(ReleaseListFile)(text),
    );
  });

const putFile = (bucket: WritableBucket, key: string, text: string) =>
  fromBucket(() =>
    bucket.put(key, text, { httpMetadata: { contentType: contentType(key) } }),
  );

export const publishFiles = (
  bucket: WritableBucket,
  files: { readonly [key: string]: string },
  list: ReleaseList,
) =>
  Effect.gen(function* () {
    yield* Effect.forEach(
      Object.entries(files),
      ([key, text]) => putFile(bucket, key, text),
      { concurrency: 4, discard: true },
    );
    yield* putFile(
      bucket,
      LIST,
      yield* Effect.orDie(Schema.encodeEffect(ReleaseListFile)(list)),
    );
  });

export interface ReadableBucket {
  readonly get: (
    key: string,
  ) => Promise<{ readonly text: () => Promise<string> } | null>;
}

export interface Bucket {
  readonly get: (key: string) => Promise<{
    readonly body: ReadableStream;
    readonly text: () => Promise<string>;
  } | null>;
}

export interface WritableBucket extends ReadableBucket {
  readonly put: (
    key: string,
    text: string,
    options: { readonly httpMetadata: { readonly contentType: string } },
  ) => Promise<unknown>;
}

export type AppFileName = keyof AppRelease['sha256'];
export type AppRelease = typeof AppRelease.Type;
export type ConnectRelease = typeof ConnectRelease.Type;
export type ReleasedApp = typeof ReleasedApp.Type;
export type ReleaseList = typeof ReleaseList.Type;
