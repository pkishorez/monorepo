import { mkdir, rename, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { Effect, Schema } from 'effect';
import type * as Sherpa from 'sherpa-onnx-node';
import { download, exists, failed, hashOf, untar } from './fetch.ts';

export const SHERPA_VERSION = '1.13.8';

export const NPM_REGISTRY = 'https://registry.npmjs.org';

export const RUNTIME_BYTES = 36_000_000;

const RUNTIME = 'runtime';

const addonPackage = () =>
  `sherpa-onnx-${process.platform === 'win32' ? 'win' : process.platform}-${process.arch}`;

export const runtimePackages = () => ['sherpa-onnx-node', addonPackage()];

const modules = (folder: string) => join(folder, RUNTIME, 'node_modules');

const Manifest = Schema.Struct({
  dist: Schema.Struct({ tarball: Schema.String, integrity: Schema.String }),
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
      catch: () =>
        failed('Could not reach the npm registry for the speech runtime.'),
    });
    if (response.status === 404)
      return yield* failed(
        `Speech to text does not run on ${process.platform}-${process.arch}.`,
      );
    if (!response.ok)
      return yield* failed(`The npm registry answered ${response.status}.`);
    const body = yield* Effect.tryPromise({
      try: () => response.json(),
      catch: () => failed(`The npm registry sent nothing for ${name}.`),
    });
    return yield* Effect.mapError(
      Schema.decodeUnknownEffect(Manifest)(body),
      () => failed(`The npm registry sent no tarball for ${name}.`),
    );
  });

const matches = (file: string, integrity: string) =>
  Effect.gen(function* () {
    const [algorithm, expected] = integrity.split('-', 2);
    if (algorithm !== 'sha512' || expected === undefined) return false;
    const found = yield* hashOf(file, 'sha512');
    return found?.base64 === expected;
  });

const installPackage = (
  folder: string,
  registry: string,
  name: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    const into = join(modules(folder), name);
    if (yield* exists(join(into, 'package.json'))) return;
    const { dist } = yield* manifest(registry, name);
    const part = `${into}.part`;
    yield* Effect.tryPromise({
      try: async () => {
        await rm(part, { recursive: true, force: true });
        await mkdir(part, { recursive: true });
      },
      catch: () => failed(`Could not make ${part}.`),
    });
    const tarball = join(folder, RUNTIME, `${name}.tgz`);
    yield* download(dist.tarball, tarball, progress);
    const intact = yield* matches(tarball, dist.integrity);
    const why = intact ? yield* untar(tarball, part) : null;
    yield* Effect.promise(() => rm(tarball, { force: true }));
    if (!intact || why !== null) {
      yield* Effect.promise(() => rm(part, { recursive: true, force: true }));
      return yield* failed(
        intact
          ? `${name} did not unpack: ${why}`
          : `${name} did not match its checksum, so it was thrown away. Try again.`,
      );
    }
    yield* Effect.tryPromise({
      try: () => rename(part, into),
      catch: () => failed(`Could not keep ${name}.`),
    });
  });

export const installRuntime = (
  folder: string,
  registry: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => mkdir(modules(folder), { recursive: true }),
      catch: () => failed(`Could not make ${folder}.`),
    });
    let before = 0;
    for (const name of runtimePackages()) {
      let last = 0;
      yield* installPackage(folder, registry, name, (done) => {
        last = done;
        return progress(before + done);
      });
      before += last;
    }
  });

export const requireSherpa = (folder: string): typeof Sherpa =>
  createRequire(join(folder, RUNTIME, 'index.js'))('sherpa-onnx-node');
