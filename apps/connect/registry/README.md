# @kestack/connect-registry

Where Connect Plugin Packages are listed and fetched: one Registry API, served from a Computer's own folder and from Connect Cloud's bucket

## Big picture

A Plugin ships as a Package: a folder of `plugin.json` and the files it
names by sha256, as [`@kestack/connect-plugin`](../plugin/README.md)
defines it. This package says where Packages live and how anyone gets
one. There are two registries with one contract. The Cloud registry holds
the official Plugins, for every Computer of the Account, in Connect Cloud's
R2 bucket. A Computer registry holds the Plugins one Computer has of its
own, in a folder on it, and the App reaches it only through that
Computer's tunnel.

Both answer the same `RegistryApi` at `/registry/rpc`, a stream of
Listings, and serve each file of a Package at
`/registry/packages/<hash>/<file>`, where the hash is the sha256 of the
Package's `plugin.json`. Every file is checked against the sha256 that
names it, wherever it is read: in the folder, on the way into the bucket,
and in the client that fetches it.

`src/contract` is the API, its paths and a client, and runs in a browser.
`src/folder` is the Computer registry, for `ke-connect` on Node, with a
shared cache of Packages that a running Instance is started from, so
editing the registry never changes a server that runs. `src/bucket` is the
Cloud registry over a small bucket interface, for Connect Cloud's Worker
and its deploy; it uses no Node API. It depends only on
`@kestack/connect-plugin`. The words are in [../CONTEXT.md](../CONTEXT.md);
the folders of a Computer are in
[ADR 0023](../docs/adr/0023-one-folder-per-computer.md), and why a
Package names its files by sha256 in
[ADR 0024](../docs/adr/0024-the-release-log-describes-the-plugin-and-each-release.md)
and [ADR 0032](../docs/adr/0032-a-custom-plugin-runs-in-a-sandbox.md).

## Install

A private workspace package: add `"@kestack/connect-registry": "workspace:*"`.

- `effect`: the API is an Effect RpcGroup, and every operation is an Effect.

## Exports

### `@kestack/connect-registry`

| Export                 | What it does                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `RegistryApi`          | The Registry API: `List`, a stream of every Package's Listing, again whenever it changes.          |
| `RegistryUnavailable`  | The error `List` fails with when the registry cannot be read.                                      |
| `RegistryClient`       | The Service that lists a registry at a base URL and fetches its files, each verified.              |
| `RegistryClient.layer` | Builds the client for one base URL, with headers such as a Computer's Key.                         |
| `fetchBytes`           | Downloads a URL's bytes.                                                                           |
| `FetchFailed`          | The error for a download that failed, and whether the file was missing.                            |
| `Listing`              | The Schema of one Package in a registry: name, about, MCP, hash, `minConnect` and which UI it has. |
| `Listings`             | The Schema of every Package in a registry.                                                         |
| `ListingsJson`         | `Listings` read from and written to JSON text.                                                     |
| `listingOf`            | The Listing of a `plugin.json` and its hash.                                                       |
| `byName`               | Sorts Listings by name.                                                                            |
| `sameListings`         | Whether two lists name the same Packages.                                                          |
| `REGISTRY_RPC_PATH`    | `/registry/rpc`, where the Registry API answers.                                                   |
| `PACKAGES_PATH`        | `/registry/packages`, under which each file of a Package is served.                                |
| `RegistryFileName`     | The Schema of a file a registry serves: `plugin.json` or a file a Package ships.                   |
| `rpcUrl`               | The URL of the Registry API under a base URL.                                                      |
| `isRpcPath`            | Whether a path is the Registry API's, with or without its trailing slash.                          |
| `filePath`             | The path of one file of a Package.                                                                 |
| `fileUrl`              | The URL of one file of a Package under a base URL.                                                 |
| `fileOfPath`           | Reads a file path back into its hash and file, or `null`.                                          |
| `contentTypeOf`        | The content type a file is served with.                                                            |
| `IMMUTABLE`            | The cache header of a file named by its hash.                                                      |
| `fileResponse`         | Answers a found file, or a 404, with its type, a sandbox for a page, and `nosniff`.                |
| `sha256`               | The sha256 in hex of some bytes, in a browser too.                                                 |
| `verify`               | Checks bytes against a sha256.                                                                     |
| `readPackage`          | Reads a `plugin.json`'s bytes into a Package.                                                      |
| `filesOf`              | The files a Package names, each with its sha256.                                                   |
| `loadPackage`          | Reads a whole Package through a function, checking every file and, if given, its hash.             |
| `PackageInvalid`       | The error for a Package or file that is not what its sha256 says, and why.                         |

### `@kestack/connect-registry/folder`

| Export             | What it does                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `ComputerRegistry` | The Service of a Computer registry: list, watch, add, remove, serve, snapshot, fetch and prune. |
| `layer`            | Builds it over a registry folder and a cache, rescanning the folder every three seconds.        |
| `handlers`         | Answers `RegistryApi` from the `ComputerRegistry`, its `List` following every change.           |
| `NameReserved`     | The error for adding a Package named as an official Plugin.                                     |
| `NotInRegistry`    | The error for a snapshot of a Plugin the registry does not have.                                |
| `RegistryFailed`   | The error for a file or folder that could not be read or written.                               |

### `@kestack/connect-registry/bucket`

| Export            | What it does                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `cloudRegistry`   | The Cloud registry over a bucket: list, serve a file, publish, write the index and prune. |
| `handlers`        | Answers `RegistryApi` from a Cloud registry, `List` once from its index.                  |
| `fromR2`          | Adapts a Worker's R2 binding to a bucket.                                                 |
| `memoryBucket`    | A bucket in memory, for tests.                                                            |
| `BucketFailed`    | The error for a bucket call that failed.                                                  |
| `INDEX_KEY`       | `index.json`, the key of the Listings.                                                    |
| `PACKAGES_PREFIX` | `packages/`, under which each Package's files are kept.                                   |
| `packageKey`      | The key of one file of a Package, `packages/<hash>/<file>`.                               |

## Usage

### Serve the Cloud registry and read it

Connect Cloud's Worker answers the Registry API and the files from its
bucket; the App, or `ke-connect`, reads them with `RegistryClient`.
Lifted from `src/bucket/tests/bucket.test.ts`.

```ts
import { Effect, Stream } from 'effect';
import { server as httpServer } from '@kestack/rpc-toolkit/rpc/http';
import {
  fileOfPath,
  fileResponse,
  isRpcPath,
  RegistryApi,
  RegistryClient,
} from '@kestack/connect-registry';
import {
  cloudRegistry,
  fromR2,
  handlers,
} from '@kestack/connect-registry/bucket';

const registry = cloudRegistry(fromR2(env.PACKAGES));
const rpc = httpServer(RegistryApi, handlers(registry));

export const answer = (request: Request) => {
  const { pathname } = new URL(request.url);
  if (isRpcPath(pathname)) return rpc(request);
  const at = fileOfPath(pathname);
  return at === null
    ? Promise.resolve(fileResponse(null))
    : Effect.runPromise(registry.file(at.hash, at.file)).then(fileResponse);
};

const read = Effect.gen(function* () {
  const client = yield* RegistryClient;
  const [listings] = yield* Stream.runCollect(Stream.take(client.list, 1));
  const ui = yield* client.file(listings![0]!.hash, 'ui.mjs');
  return new TextDecoder().decode(ui);
}).pipe(Effect.provide(RegistryClient.layer(origin)));
```

- `isRpcPath` takes `/registry/rpc/` too: the HTTP client sends the call there.
- `client.file` fetches the Package's `plugin.json` once, checks it against its hash, then checks the file against the sha256 it names; a changed file fails with `PackageInvalid`.
- For a Computer registry, `RegistryClient.layer(tunnel, { headers: { 'ke-connect-key': key } })`.

### Publish official Plugins at deploy

Lifted from the same test. `publish` takes a Package's files as bytes.

```ts
const registry = cloudRegistry(bucket);
const todos = yield * registry.publish(todosFiles);
const notes = yield * registry.publish(notesFiles);
yield * registry.writeIndex([todos.listing, notes.listing]);
yield * registry.prune([todos.hash, notes.hash, ...previousHashes]);
```

- `publish` checks every file against `plugin.json`, uploads only what is not there yet, and `plugin.json` last, so a Package is whole once it is there.
- `writeIndex` refuses a Listing whose Package is not published; `prune` deletes every `packages/<hash>/…` not kept.

### Keep a Computer registry

`ke-connect` keeps one in `<computer folder>/registry/`. Lifted from
`src/folder/tests/folder.test.ts`.

```ts
import { Effect } from 'effect';
import { ComputerRegistry, layer } from '@kestack/connect-registry/folder';

const started = Effect.gen(function* () {
  const registry = yield* ComputerRegistry;
  yield* registry.add({ path: '/Users/ada/notes/dist' });
  const snapshot = yield* registry.snapshot('notes');
  const todos = yield* registry.fetchPackage(cloudOrigin, todosHash);
  yield* registry.prune([snapshot.hash, todos.hash]);
  return [snapshot.path, todos.path];
}).pipe(
  Effect.provide(
    layer({ folder, cache, reserved: Effect.succeed(new Set(['todos'])) }),
  ),
);
```

- Each folder in `registry/` is a Package as installed; one whose `plugin.json` names another Plugin, names a missing or changed file, or takes an official Plugin's name is skipped, its reason logged once.
- `add` takes a Package folder or the URL of its `plugin.json`, checks every file, and swaps the folder in whole; `watch` and `List` follow every change.
- `snapshot` and `fetchPackage` keep a Package in `<cache>/packages/<hash>/`, where an Instance runs it; `prune` deletes cached Packages not kept once unused for an hour, since every Computer on the machine shares the cache.
