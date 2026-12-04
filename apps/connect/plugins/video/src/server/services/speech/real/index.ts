import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { type Progress, Speech } from '../contract/index.ts';
import { download, exists, sizeAt, sizeOf, untar } from './download.ts';
import { loadRecognizer, MODEL_FILES } from './recognizer.ts';
import {
  installRuntime,
  NPM_REGISTRY,
  requireSherpa,
  runtimeInstalled,
} from './runtime.ts';

export const PARAKEET_FILES =
  'https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8/resolve/1ab9323565ddb038682214b292f588070a538ce2/';

export const PARAKEET_URL =
  'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2';

const FOLDER = 'speech';

const MODEL = 'model';

const TARBALL = 'model.tar.bz2';

const modelInstalled = (folder: string) =>
  Effect.gen(function* () {
    if (yield* exists(join(folder, TARBALL))) return false;
    for (const file of MODEL_FILES)
      if (!(yield* exists(join(folder, file)))) return false;
    return true;
  });

const fromFiles = (base: string, folder: string, progress: Progress) =>
  Effect.gen(function* () {
    const sizes = yield* Effect.forEach(
      MODEL_FILES,
      (file) => sizeAt(`${base}${file}`),
      { concurrency: 'unbounded' },
    );
    const sum = sizes.reduce((all, size) => all + size, 0);
    const total = sum > 0 ? sum : null;
    let before = 0;
    for (const file of MODEL_FILES) {
      const whole = join(folder, file);
      if (!(yield* exists(whole))) {
        const part = `${whole}.part`;
        yield* download(`${base}${file}`, part, (done) =>
          progress({
            done:
              total === null ? before + done : Math.min(before + done, total),
            total,
          }),
        );
        yield* Effect.tryPromise({
          try: () => rename(part, whole),
          catch: EdgeFailed.failedWith(`Could not keep ${file}`),
        });
      }
      before += yield* sizeOf(whole);
    }
  });

const fromTarball = (url: string, folder: string, progress: Progress) =>
  Effect.gen(function* () {
    const tarball = join(folder, TARBALL);
    const known = (yield* sizeAt(url)) || null;
    yield* download(url, tarball, (done, total) =>
      progress({ done, total: known ?? total }),
    );
    const why = yield* untar(tarball, folder, 'bzip2');
    yield* Effect.promise(() => rm(tarball, { force: true }));
    if (why !== null)
      return yield* new EdgeFailed({
        message: `The speech model did not unpack: ${why}`,
      });
  });

export const sherpa = (options: SherpaOptions = {}) =>
  Layer.effect(
    Speech,
    Effect.gen(function* () {
      const disk = yield* Disk;
      const folder = disk.at(FOLDER);
      const model = join(folder, MODEL);
      const files =
        options.files === undefined ? PARAKEET_FILES : options.files;
      const tarball = options.tarball ?? PARAKEET_URL;
      const registry = options.registry ?? NPM_REGISTRY;
      const made = (path: string) =>
        Effect.tryPromise({
          try: () => mkdir(path, { recursive: true }),
          catch: EdgeFailed.failedWith(`Could not make ${path}`),
        });
      return Speech.of({
        runtimeInstalled: runtimeInstalled(folder),
        installRuntime: (progress) =>
          Effect.andThen(
            made(folder),
            installRuntime(folder, registry, progress),
          ),
        modelInstalled: modelInstalled(model),
        installModel: (progress) =>
          Effect.gen(function* () {
            if (yield* modelInstalled(model)) return;
            yield* made(model);
            yield* files === null
              ? fromTarball(tarball, model, progress)
              : fromFiles(files, model, progress).pipe(
                  Effect.catch(() =>
                    Effect.gen(function* () {
                      for (const file of MODEL_FILES)
                        yield* Effect.promise(() =>
                          rm(join(model, `${file}.part`), { force: true }),
                        );
                      yield* fromTarball(tarball, model, progress);
                    }),
                  ),
                );
            if (!(yield* modelInstalled(model)))
              return yield* new EdgeFailed({
                message: `The speech model was fetched without ${MODEL_FILES.join(', ')}`,
              });
          }),
        load: loadRecognizer(model, () => requireSherpa(folder)),
      });
    }),
  );

export interface SherpaOptions {
  readonly files?: string | null;
  readonly tarball?: string;
  readonly registry?: string;
}
