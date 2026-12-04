import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import { EdgeFailed } from '../../programs/contract/index.ts';
import type { Progress } from '../contract/index.ts';
import { download, exists, sizeAt, untar } from './download.ts';

export const SHERPA_VERSION = '1.13.8';

export const NPM_REGISTRY = 'https://registry.npmjs.org';

const RUNTIME = 'runtime';

const addonPackage = () =>
  `sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`;

export const runtimePackages = () => ['sherpa-onnx-node', addonPackage()];

const modules = (folder: string) => join(folder, RUNTIME, 'node_modules');

const Manifest = Schema.Struct({
  dist: Schema.Struct({ tarball: Schema.String, integrity: Schema.String }),
});

const failed = (message: string) => (cause?: unknown) =>
  new EdgeFailed({
    message:
      cause === undefined ? message : `${message}: ${EdgeFailed.whyOf(cause)}`,
  });

export const runtimeInstalled = (folder: string) =>
  Effect.gen(function* () {
    for (const name of runtimePackages())
      if (!(yield* exists(join(modules(folder), name, 'package.json'))))
        return false;
    return true;
  });

const manifest = (registry: string, name: string) =>
  Effect.gen(function* () {
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(`${registry}/${name}/${SHERPA_VERSION}`, { signal }),
      catch: failed(`Could not reach ${registry}`),
    });
    if (response.status === 404)
      return yield* failed(
        `Speech to text does not run on ${process.platform}-${process.arch}`,
      )();
    if (!response.ok)
      return yield* failed(`${registry} answered ${response.status}`)();
    const body = yield* Effect.tryPromise({
      try: () => response.json(),
      catch: failed(`${registry} sent no manifest for ${name}`),
    });
    return yield* Schema.decodeUnknownEffect(Manifest)(body).pipe(
      Effect.mapError(failed(`${registry} sent no tarball for ${name}`)),
    );
  });

const matches = (file: string, integrity: string) =>
  Effect.promise(
    () =>
      new Promise<boolean>((resolve) => {
        const [algorithm, expected] = integrity.split('-', 2);
        if (algorithm !== 'sha512' || expected === undefined)
          return resolve(false);
        const hash = createHash('sha512');
        createReadStream(file)
          .on('data', (chunk) => hash.update(chunk))
          .on('error', () => resolve(false))
          .on('end', () => resolve(hash.digest('base64') === expected));
      }),
  );

const installPackage = (
  folder: string,
  name: string,
  tarballUrl: string,
  integrity: string,
  progress: (done: number, total: number | null) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const into = join(modules(folder), name);
    const part = `${into}.part`;
    yield* Effect.tryPromise({
      try: async () => {
        await rm(part, { recursive: true, force: true });
        await mkdir(part, { recursive: true });
      },
      catch: failed(`Could not make ${part}`),
    });
    const tarball = join(folder, RUNTIME, `${name}.tgz`);
    yield* download(tarballUrl, tarball, progress);
    const intact = yield* matches(tarball, integrity);
    const why = intact ? yield* untar(tarball, part, 'gzip') : null;
    yield* Effect.promise(() => rm(tarball, { force: true }));
    if (!intact || why !== null) {
      yield* Effect.promise(() => rm(part, { recursive: true, force: true }));
      return yield* failed(
        intact
          ? `${name} did not unpack: ${why}`
          : `${name} did not match its checksum`,
      )();
    }
    yield* Effect.tryPromise({
      try: () => rename(part, into),
      catch: failed(`Could not keep ${name}`),
    });
  });

export const installRuntime = (
  folder: string,
  registry: string,
  progress: Progress,
) =>
  Effect.gen(function* () {
    const missing: Array<{ name: string; tarball: string; integrity: string }> =
      [];
    for (const name of runtimePackages()) {
      if (yield* exists(join(modules(folder), name, 'package.json'))) continue;
      const { dist } = yield* manifest(registry, name);
      missing.push({ name, ...dist });
    }
    if (missing.length === 0) return;
    const sizes = yield* Effect.forEach(
      missing,
      ({ tarball }) => sizeAt(tarball),
      { concurrency: 'unbounded' },
    );
    const totalOf = () =>
      sizes.every((size) => size > 0)
        ? sizes.reduce((all, size) => all + size, 0)
        : null;
    let before = 0;
    for (const [at, item] of missing.entries()) {
      yield* installPackage(
        folder,
        item.name,
        item.tarball,
        item.integrity,
        (done, total) => {
          if (total !== null) sizes[at] = total;
          return progress({ done: before + done, total: totalOf() });
        },
      );
      before += sizes[at] ?? 0;
    }
  });

export const requireSherpa = (
  folder: string,
): typeof import('sherpa-onnx-node') =>
  createRequire(join(folder, RUNTIME, 'index.js'))('sherpa-onnx-node');
