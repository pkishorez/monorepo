import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { DateTime, Duration, Effect, Layer } from 'effect';
import { messageOf } from '../../../shared/index.ts';
import { run } from '../../../system/index.ts';
import { Folder } from '../../folder/contract/index.ts';
import { DownloadFailed, Downloads } from '../contract/index.ts';
import type { Download, Wanted } from '../contract/index.ts';
import {
  checked,
  fileNameOf,
  folderNameOf,
  UNPACKED,
} from '../shared/index.ts';
import { info } from './info.ts';
import { save, sha256Of } from './save.ts';

const HOME = 'downloads';
const LEFT_BY_A_CRASH = Duration.days(1);

const failed =
  (name: string, reason: DownloadFailed['reason'], doing: string) =>
  (cause: unknown) =>
    new DownloadFailed({
      name,
      reason,
      message: `Could not ${doing}: ${messageOf(cause)}`,
    });

const onDisk = <A>(name: string, doing: string, work: () => Promise<A>) =>
  Effect.tryPromise({ try: work, catch: failed(name, 'disk', doing) });

export const downloadsLayer = Layer.effect(Downloads)(
  Effect.gen(function* () {
    const folder = yield* Folder;

    const infoOf = (name: string) =>
      folder.json(`${HOME}/${name}/info.json`, info);

    const pathOf = (name: string) =>
      Effect.mapError(
        folder.path(`${HOME}/${name}`),
        failed(name, 'disk', `use the folder of ${name}`),
      );

    const namesHere = Effect.flatMap(pathOf('.'), (home) =>
      onDisk(HOME, 'read the downloads', async () => {
        await mkdir(home, { recursive: true, mode: 0o700 });
        return readdir(home);
      }),
    );

    const here = Effect.gen(function* () {
      const names = (yield* namesHere).filter((name) => !name.startsWith('.'));
      const found = yield* Effect.forEach(names, (name) =>
        Effect.all({
          name: Effect.succeed(name),
          path: pathOf(name),
          info: Effect.mapError(
            infoOf(name).get,
            failed(name, 'disk', `read what ${name} is`),
          ),
        }),
      );
      return found.filter(
        (one) =>
          one.info.file !== '' && existsSync(join(one.path, one.info.file)),
      );
    });

    const used = (name: string, change: Partial<typeof info.default> = {}) =>
      Effect.flatMap(DateTime.now, (lastUsedAt) =>
        Effect.mapError(
          infoOf(name).set({ ...change, lastUsedAt }),
          failed(name, 'disk', `write what ${name} is`),
        ),
      );

    const inPassing = <A>(
      work: (made: {
        readonly name: string;
        readonly path: string;
      }) => Effect.Effect<A, DownloadFailed>,
    ) =>
      Effect.acquireUseRelease(
        Effect.gen(function* () {
          const name = `.${randomUUID()}`;
          const path = yield* pathOf(name);
          yield* onDisk(name, 'make a folder', () =>
            mkdir(path, { recursive: true, mode: 0o700 }),
          );
          return { name, path };
        }),
        work,
        ({ path }) =>
          Effect.ignore(
            onDisk(path, 'tidy up', () =>
              rm(path, { recursive: true, force: true }),
            ),
          ),
      );

    const kept = (wanted: Wanted) =>
      Effect.map(here, (all) =>
        all.find((one) => one.info.sha256 === wanted.sha256),
      );

    const remove = (name: string) =>
      Effect.flatMap(pathOf(name), (path) =>
        onDisk(name, `delete ${name}`, () =>
          rm(path, { recursive: true, force: true }),
        ),
      );

    const download = (wanted: Wanted) =>
      inPassing((passing) =>
        Effect.gen(function* () {
          const file = fileNameOf(wanted);
          const got = yield* Effect.tryPromise({
            try: (signal) => save(wanted.url, join(passing.path, file), signal),
            catch: failed(
              wanted.name,
              'not-downloaded',
              `download ${wanted.name} from ${wanted.url}`,
            ),
          });
          if (got.sha256 !== wanted.sha256)
            return yield* new DownloadFailed({
              name: wanted.name,
              reason: 'wrong-sha256',
              message: `${wanted.url} is not the file expected: its SHA-256 is ${got.sha256}, not ${wanted.sha256}`,
            });
          yield* used(passing.name, {
            ...wanted,
            ...got,
            file,
            downloadedAt: yield* DateTime.now,
          });
          const name = folderNameOf(wanted);
          const path = yield* pathOf(name);
          const putInPlace = onDisk(name, `keep ${name}`, () =>
            rename(passing.path, path),
          );
          const mine = { name, path, info: { file } };
          const replace = Effect.andThen(remove(name), putInPlace);
          return yield* Effect.as(putInPlace, mine).pipe(
            Effect.catch(() =>
              Effect.flatMap(kept(wanted), (already) =>
                already === undefined
                  ? Effect.as(replace, mine)
                  : Effect.succeed(already),
              ),
            ),
          );
        }),
      );

    const got = (given: Wanted) =>
      Effect.gen(function* () {
        const wanted = yield* checked(given);
        const found = yield* kept(wanted);
        if (found === undefined) return yield* download(wanted);
        yield* used(found.name);
        return found;
      });

    const unpack = (from: {
      readonly name: string;
      readonly path: string;
      readonly info: { readonly file: string };
    }) =>
      inPassing((passing) =>
        Effect.gen(function* () {
          const into = join(from.path, UNPACKED);
          const ran = yield* run('tar', [
            '-xof',
            join(from.path, from.info.file),
            '-C',
            passing.path,
          ]);
          if (!ran.ok)
            return yield* failed(
              from.name,
              'not-unpacked',
              `unpack ${from.info.file}`,
            )(ran.why);
          yield* onDisk(from.name, `keep what ${from.name} held`, () =>
            rename(passing.path, into),
          ).pipe(
            Effect.catchIf(
              () => existsSync(into),
              () => Effect.void,
            ),
          );
          return into;
        }),
      );

    const list = Effect.map(here, (all) =>
      all.map(({ path, info: { file, ...rest } }): Download => ({
        ...rest,
        path: join(path, file),
      })),
    );

    const removeLeftovers = Effect.gen(function* () {
      const before = DateTime.subtractDuration(
        yield* DateTime.now,
        LEFT_BY_A_CRASH,
      );
      const names = (yield* namesHere).filter((name) => name.startsWith('.'));
      for (const name of names) {
        const path = yield* pathOf(name);
        const { mtimeMs } = yield* onDisk(name, `look at ${name}`, () =>
          stat(path),
        );
        if (mtimeMs < DateTime.toEpochMillis(before)) yield* remove(name);
      }
    });

    const getAt = (given: Wanted, at: string) =>
      Effect.gen(function* () {
        const wanted = yield* checked(given);
        const path = yield* Effect.mapError(
          folder.path(at),
          failed(wanted.name, 'disk', `use ${at}`),
        );
        if (existsSync(path)) {
          const there = yield* Effect.tryPromise({
            try: (signal) => sha256Of(path, signal),
            catch: failed(wanted.name, 'disk', `read ${at}`),
          });
          if (there === wanted.sha256) return path;
        }
        return yield* Effect.acquireUseRelease(
          Effect.succeed(`${path}.${randomUUID()}.part`),
          (part) =>
            Effect.gen(function* () {
              const got = yield* Effect.tryPromise({
                try: (signal) => save(wanted.url, part, signal),
                catch: failed(
                  wanted.name,
                  'not-downloaded',
                  `download ${wanted.name} from ${wanted.url}`,
                ),
              });
              if (got.sha256 !== wanted.sha256)
                return yield* new DownloadFailed({
                  name: wanted.name,
                  reason: 'wrong-sha256',
                  message: `${wanted.url} is not the file expected: its SHA-256 is ${got.sha256}, not ${wanted.sha256}`,
                });
              yield* onDisk(wanted.name, `put ${at} in place`, () =>
                rename(part, path),
              );
              return path;
            }),
          (part) =>
            Effect.ignore(
              onDisk(part, 'tidy up', () => rm(part, { force: true })),
            ),
        );
      });

    return {
      get: (wanted) =>
        Effect.map(got(wanted), (one) => join(one.path, one.info.file)),
      getAt,
      getUnpacked: (wanted) =>
        Effect.flatMap(got(wanted), (one) => {
          const into = join(one.path, UNPACKED);
          return existsSync(into) ? Effect.succeed(into) : unpack(one);
        }),
      list,
      cleanUp: ({ unusedFor }) =>
        Effect.gen(function* () {
          const before = DateTime.subtractDuration(
            yield* DateTime.now,
            unusedFor,
          );
          const unused = (yield* list).filter(({ lastUsedAt }) =>
            DateTime.isLessThan(lastUsedAt, before),
          );
          yield* Effect.forEach(unused, (one) => remove(folderNameOf(one)));
          yield* removeLeftovers;
          return unused;
        }),
      sha256: (path) =>
        Effect.tryPromise({
          try: (signal) => sha256Of(path, signal),
          catch: failed(path, 'disk', `read ${path}`),
        }),
    };
  }),
);
