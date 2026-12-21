import { Context, Effect, Layer, Option, Schema } from 'effect';
import {
  AppId,
  AppManifest,
  AppVersion,
} from '@kestack/connect-contracts/cloud/for-connect-server';

const CONTENT_TYPES = {
  'app.json': 'application/json',
  'server.mjs': 'text/javascript',
  'ui.mjs': 'text/javascript',
} as const;

export const contentType = (name: AppFileName) => CONTENT_TYPES[name];

export const MANIFEST: AppFileName = 'app.json';
const ROOT = 'apps/';

export interface AppsList {
  readonly list: (options: {
    readonly prefix: string;
    readonly cursor?: string;
  }) => Promise<{
    readonly objects: ReadonlyArray<{ readonly key: string }>;
    readonly truncated: boolean;
    readonly cursor?: string;
  }>;
  readonly get: (
    key: string,
  ) => Promise<{ readonly text: () => Promise<string> } | null>;
}

export interface AppsBucket extends AppsList {
  readonly get: (key: string) => Promise<{
    readonly body: ReadableStream;
    readonly text: () => Promise<string>;
  } | null>;
}

export interface AppsShelf extends AppsList {
  readonly put: (
    key: string,
    text: string,
    options: { readonly httpMetadata: { readonly contentType: string } },
  ) => Promise<unknown>;
}

export class Catalog extends Context.Service<
  Catalog,
  {
    readonly apps: Effect.Effect<ReadonlyArray<CatalogApp>>;
    readonly app: (
      id: string,
      version: string,
    ) => Effect.Effect<AppManifest | null>;
    readonly file: (
      id: string,
      version: string,
      name: string,
    ) => Effect.Effect<AppFile | null>;
    readonly url: (id: string, version: string, name: AppFileName) => string;
  }
>()('Cloud/service/Catalog') {}

export const keyFor = (id: string, version: string, name: string) =>
  `${ROOT}${id}/${version}/${name}`;

const isAppFileName = (name: string): name is AppFileName =>
  Object.hasOwn(CONTENT_TYPES, name);

const isAppVersion = (id: string, version: string) =>
  Schema.is(AppId)(id) && Schema.is(AppVersion)(version);

const numbers = (version: string) => version.split('.').map(Number);

export const newestFirst = (
  a: { readonly version: string },
  b: { readonly version: string },
) => {
  const [left, right] = [numbers(a.version), numbers(b.version)];
  const length = Math.max(left.length, right.length);
  const differing = Array.from(
    { length },
    (_, at) => (right[at] ?? 0) - (left[at] ?? 0),
  ).find((difference) => difference !== 0);
  return differing ?? 0;
};

const fromBucket = <A>(work: () => Promise<A>) =>
  Effect.orDie(Effect.tryPromise(work));

const everyKey = (bucket: AppsList) =>
  Effect.gen(function* () {
    const keys: Array<string> = [];
    let cursor: string | undefined;
    do {
      const page = yield* fromBucket(() =>
        bucket.list(
          cursor === undefined ? { prefix: ROOT } : { prefix: ROOT, cursor },
        ),
      );
      keys.push(...page.objects.map(({ key }) => key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor !== undefined);
    return keys;
  });

const readManifest = (bucket: AppsList, key: string) =>
  Effect.gen(function* () {
    const object = yield* fromBucket(() => bucket.get(key));
    if (object === null) return Option.none();
    const text = yield* fromBucket(() => object.text());
    const manifest = yield* Schema.decodeUnknownEffect(
      Schema.fromJsonString(AppManifest),
    )(text).pipe(Effect.option);
    if (Option.isNone(manifest)) {
      yield* Effect.logWarning(`${key} is not an App's manifest`);
      return Option.none();
    }
    const { id, version } = manifest.value;
    if (keyFor(id, version, MANIFEST) === key) return manifest;
    yield* Effect.logWarning(`${key} says it is ${id} ${version}`);
    return Option.none();
  });

export const listCatalog = (bucket: AppsList) =>
  Effect.gen(function* () {
    const keys = (yield* everyKey(bucket)).filter((key) =>
      key.endsWith(`/${MANIFEST}`),
    );
    const manifests = (yield* Effect.forEach(keys, (key) =>
      readManifest(bucket, key),
    )).flatMap((manifest) => Option.toArray(manifest));
    const ids = [...new Set(manifests.map(({ id }) => id))].sort();
    return ids.map((id): CatalogApp => ({
      id,
      versions: manifests
        .filter((manifest) => manifest.id === id)
        .sort(newestFirst),
    }));
  });

export const catalogLayer = (bucket: AppsBucket, site: string) =>
  Layer.succeed(Catalog)({
    apps: listCatalog(bucket),
    app: (id, version) =>
      isAppVersion(id, version)
        ? Effect.map(
            readManifest(bucket, keyFor(id, version, MANIFEST)),
            Option.getOrNull,
          )
        : Effect.succeed(null),
    file: (id, version, name) =>
      Effect.gen(function* () {
        if (!isAppFileName(name) || !isAppVersion(id, version)) return null;
        const object = yield* fromBucket(() =>
          bucket.get(keyFor(id, version, name)),
        );
        return object === null
          ? null
          : { body: object.body, contentType: contentType(name) };
      }),
    url: (id, version, name) =>
      new URL(`/${keyFor(id, version, name)}`, site).href,
  });

export interface CatalogApp {
  readonly id: string;
  readonly versions: ReadonlyArray<AppManifest>;
}

export interface AppFile {
  readonly body: ReadableStream;
  readonly contentType: string;
}

export type AppFileName = keyof typeof CONTENT_TYPES;
