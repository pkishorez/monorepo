import { mkdir, rename, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { Effect } from 'effect';
import type * as Sherpa from 'sherpa-onnx-node';
import { download, exists, failed, readHash, untar } from './fetch.ts';

const VERSION = '1.13.8';
const RUNTIME = 'runtime';
const LOADER = 'sherpa-onnx-node';

export const RUNTIME_BYTES = 36_000_000;

const SHA512: Readonly<Record<string, string>> = {
  [LOADER]:
    'MsDMBdhLFTZ1GwvcGSSQhnS7g/EA8OMH6IYysCVUOM7j8Icty9KRc0E6YT1A5fWBsZwRfKOeh88QC95aRvS8ag==',
  'sherpa-onnx-darwin-arm64':
    'FPNgJMgnWVl/KhRTIhG3KL3A4Om63Rn4YKXc9/uHY7SzLcvqLJLc/h7UBWJwduXvv7K18t5NpxHR6XgXn4sjWw==',
  'sherpa-onnx-darwin-x64':
    '7BLRpjM6w4f9W46/nmkmq8lEKUayhebvcpslCVQ+6QN2uReYlZEMDZlSpXMjme+hUFrPfRz8P3UNq8ep/4d19g==',
  'sherpa-onnx-linux-x64':
    '6plnhjagsSeTntCgnlag86hWbs/uZE9Crms1LgOb68/1nKsIQjMd+WG519m+aPwT6TrsBOiEMzrx41t8sL5L5g==',
  'sherpa-onnx-linux-arm64':
    'Tlg7a70b/Wge3OF8IgTHF9jhSVCsLyKQKhwc4BsJ5A+dL/SrFtGBjzuHp4XeLhiiOT7afCxX5PdSn/D4c8Lnuw==',
};

const packages = () => [
  LOADER,
  `sherpa-onnx-${process.platform}-${process.arch}`,
];

const modules = (folder: string) => join(folder, RUNTIME, 'node_modules');

const isThere = (folder: string, name: string) =>
  exists(join(modules(folder), name, 'package.json'));

export const runtimeInstalled = (folder: string) =>
  Effect.map(
    Effect.forEach(packages(), (name) => isThere(folder, name)),
    (found) => found.every(Boolean),
  );

const installPackage = (
  folder: string,
  name: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    if (yield* isThere(folder, name)) return;
    const sha512 = SHA512[name];
    if (sha512 === undefined)
      return yield* failed(
        `Listening does not work on ${process.platform}-${process.arch}`,
      );
    const into = join(modules(folder), name);
    const part = `${into}.part`;
    const tarball = `${into}.tgz`;
    yield* Effect.gen(function* () {
      yield* Effect.tryPromise({
        try: async () => {
          await rm(part, { recursive: true, force: true });
          await rm(tarball, { force: true });
          await mkdir(part, { recursive: true });
        },
        catch: () => failed(`Could not make ${part}`),
      });
      yield* download(
        `https://registry.npmjs.org/${name}/-/${name}-${VERSION}.tgz`,
        tarball,
        progress,
      );
      if ((yield* readHash(tarball, 'sha512', 'base64')) !== sha512)
        return yield* failed(
          `${name} did not match its checksum, so it was thrown away. Retry it.`,
        );
      yield* untar(tarball, part);
      yield* Effect.tryPromise({
        try: () => rename(part, into),
        catch: () => failed(`Could not keep ${name}`),
      });
    }).pipe(
      Effect.ensuring(
        Effect.promise(async () => {
          await rm(tarball, { force: true });
          await rm(part, { recursive: true, force: true });
        }),
      ),
    );
  });

export const installRuntime = (
  folder: string,
  progress: (done: number) => Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    let before = 0;
    for (const name of packages()) {
      let last = 0;
      yield* installPackage(folder, name, (done) => {
        last = done;
        return progress(before + done);
      });
      before += last;
    }
  });

export const requireSherpa = (folder: string): typeof Sherpa =>
  createRequire(join(folder, RUNTIME, 'index.js'))(LOADER);
