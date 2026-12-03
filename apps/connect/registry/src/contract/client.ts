import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { PACKAGE_FILE, type PluginPackage } from '@kestack/connect-plugin';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import { RegistryApi, type RegistryUnavailable } from './api.js';
import type { Listings } from './listing.js';
import { fileUrl, type RegistryFileName, rpcUrl } from './paths.js';
import { PackageInvalid, readPackage, verify } from './verify.js';

export class FetchFailed extends Schema.TaggedError<FetchFailed>()(
  'FetchFailed',
  {
    url: Schema.String,
    message: Schema.String,
    missing: Schema.Boolean,
  },
) {}

const messageOf = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

export interface FetchOptions {
  readonly headers?: Record<string, string>;
  readonly credentials?: RequestCredentials;
}

export const fetchBytes = (
  url: string,
  options: FetchOptions = {},
): Effect.Effect<Uint8Array, FetchFailed> =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(url, {
          signal,
          ...(options.headers === undefined
            ? {}
            : { headers: options.headers }),
          ...(options.credentials === undefined
            ? {}
            : { credentials: options.credentials }),
        }),
      catch: (cause) =>
        new FetchFailed({
          url,
          message: `could not reach it: ${messageOf(cause)}`,
          missing: false,
        }),
    });
    if (!response.ok)
      return yield* new FetchFailed({
        url,
        message: `the server answered ${response.status}`,
        missing: response.status === 404,
      });
    const body = yield* Effect.tryPromise({
      try: () => response.arrayBuffer(),
      catch: (cause) =>
        new FetchFailed({
          url,
          message: `the download broke off: ${messageOf(cause)}`,
          missing: false,
        }),
    });
    return new Uint8Array(body);
  });

export class RegistryClient extends Context.Service<
  RegistryClient,
  {
    readonly base: string;
    readonly list: Stream.Stream<Listings, FetchFailed | RegistryUnavailable>;
    readonly package: (
      hash: string,
    ) => Effect.Effect<PluginPackage, FetchFailed | PackageInvalid>;
    readonly file: (
      hash: string,
      file: RegistryFileName,
    ) => Effect.Effect<Uint8Array, FetchFailed | PackageInvalid>;
    readonly fileUrl: (hash: string, file: RegistryFileName) => string;
  }
>()('ConnectRegistry/RegistryClient') {
  static readonly layer = (base: string, options: FetchOptions = {}) =>
    Layer.sync(RegistryClient, () => makeClient(base, options));
}

const makeClient = (
  base: string,
  options: FetchOptions,
): RegistryClient['Service'] => {
  const url = rpcUrl(base);
  const protocol = httpClient(RegistryApi, {
    url,
    credentials: options.credentials,
    headers: options.headers,
  });
  const manifests = new Map<string, PluginPackage>();
  const packageOf = (hash: string) =>
    Effect.suspend(() => {
      const known = manifests.get(hash);
      if (known !== undefined) return Effect.succeed(known);
      return fetchBytes(fileUrl(base, hash, PACKAGE_FILE), options).pipe(
        Effect.flatMap((bytes) => verify(bytes, hash, PACKAGE_FILE)),
        Effect.flatMap(readPackage),
        Effect.tap((read) => Effect.sync(() => manifests.set(hash, read))),
      );
    });
  return {
    base,
    list: Stream.unwrap(
      Effect.map(RpcClient.make(RegistryApi), (client) => client.List()),
    ).pipe(
      Stream.provide(protocol),
      Stream.mapError((error) =>
        error._tag === 'RegistryUnavailable'
          ? error
          : new FetchFailed({ url, message: error.message, missing: false }),
      ),
    ),
    package: packageOf,
    file: (hash, file) =>
      Effect.gen(function* () {
        const expected =
          file === PACKAGE_FILE ? hash : (yield* packageOf(hash)).files[file];
        if (expected === undefined)
          return yield* new PackageInvalid({
            why: `${hash} has no ${file}`,
          });
        const bytes = yield* fetchBytes(fileUrl(base, hash, file), options);
        return yield* verify(bytes, expected, file);
      }),
    fileUrl: (hash, file) => fileUrl(base, hash, file),
  };
};
