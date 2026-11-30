import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  utimesSync,
} from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { Duration, Effect, Layer } from 'effect';
import { Locks } from '../../locks/contract/index.js';
import {
  CacheError,
  DownloadFailed,
  Downloads,
  HashMismatch,
} from '../contract/index.js';
import { messageOf, transfer } from './transfer.js';

const WAIT = Duration.minutes(30);
const SHA256 = /^[a-f0-9]{64}$/;
const PART = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const PARTIAL = '.partial-';

const cacheError = (path: string) => (cause: unknown) =>
  new CacheError({ path, message: messageOf(cause) });

const attempt = <A>(path: string, run: () => A) =>
  Effect.try({ try: run, catch: cacheError(path) });

const check = (path: string, test: boolean, problem: string) =>
  test ? Effect.void : Effect.fail(new CacheError({ path, message: problem }));

const isEntry = (file: string) =>
  file.split('/').every((part) => PART.test(part));

const markUsed = (path: string) =>
  attempt(path, () => {
    const now = new Date();
    utimesSync(path, now, now);
  });

const filesUnder = (root: string, folder = root): ReadonlyArray<string> =>
  readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.name.startsWith(PARTIAL)) return [path];
    return entry.isDirectory() ? filesUnder(root, path) : [path];
  });

const removeEmpty = (root: string, folder: string) => {
  let at = folder;
  while (at !== root && at.startsWith(root) && readdirSync(at).length === 0) {
    rmdirSync(at);
    at = dirname(at);
  }
};

const make = (root: string, locks: Locks['Service']) => {
  const entry = <E>(
    file: string,
    produce: (path: string) => Effect.Effect<void, E>,
  ) =>
    Effect.gen(function* () {
      const path = join(root, file);
      yield* check(path, isEntry(file), `"${file}" is not a cache entry`);
      if (existsSync(path)) {
        yield* markUsed(path);
        return path;
      }
      const folder = dirname(path);
      yield* attempt(folder, () => mkdirSync(folder, { recursive: true }));
      yield* locks.hold(path, WAIT).pipe(Effect.mapError(cacheError(path)));
      if (!existsSync(path)) {
        const partial = yield* Effect.acquireRelease(
          attempt(folder, () =>
            mkdtempSync(join(folder, `${PARTIAL}${basename(path)}-`)),
          ),
          (made) =>
            Effect.sync(() => rmSync(made, { recursive: true, force: true })),
        );
        const made = join(partial, basename(path));
        yield* produce(made);
        yield* attempt(path, () => renameSync(made, path));
      }
      yield* markUsed(path);
      return path;
    }).pipe(Effect.scoped);

  return Downloads.of({
    fetch: ({ url, sha256, file }, onProgress = () => Effect.void) => {
      const expected = sha256.toLowerCase();
      return Effect.gen(function* () {
        yield* check(
          root,
          SHA256.test(expected),
          `"${sha256}" is not a sha256 in hex`,
        );
        return yield* entry(file, (path) =>
          transfer(url, path, onProgress).pipe(
            Effect.mapError(
              ({ message, missing }) =>
                new DownloadFailed({ url, message, missing }),
            ),
            Effect.flatMap((actual) =>
              actual === expected
                ? Effect.void
                : Effect.fail(new HashMismatch({ url, expected, actual })),
            ),
          ),
        );
      });
    },
    ensure: ({ file, produce }) => entry(file, produce),
    use: (file) =>
      Effect.suspend(() => {
        const path = join(root, file);
        return isEntry(file) && existsSync(path) ? markUsed(path) : Effect.void;
      }),
    prune: ({ olderThan, keep = [] }) =>
      Effect.gen(function* () {
        if (!existsSync(root)) return [];
        const before =
          Date.now() - Duration.toMillis(Duration.fromInputUnsafe(olderThan));
        const kept = new Set(keep);
        const removed: Array<string> = [];
        for (const path of yield* attempt(root, () => filesUnder(root))) {
          const partial = basename(path).startsWith(PARTIAL);
          const file = relative(root, path).split(sep).join('/');
          if (!partial) {
            if (kept.has(file)) continue;
            if ((yield* attempt(path, () => statSync(path).mtimeMs)) > before)
              continue;
          }
          const locked = partial
            ? join(
                dirname(path),
                basename(path)
                  .slice(PARTIAL.length)
                  .replace(/-[^-]*$/, ''),
              )
            : path;
          const free = yield* locks
            .tryHold(locked)
            .pipe(Effect.mapError(cacheError(path)));
          if (!free) continue;
          yield* attempt(path, () => {
            rmSync(path, { recursive: true, force: true });
            removeEmpty(root, dirname(path));
          });
          if (!partial) removed.push(file);
        }
        return removed;
      }).pipe(Effect.scoped),
  });
};

export const layer = (cache: string) =>
  Layer.effect(
    Downloads,
    Effect.map(Locks, (locks) => make(cache, locks)),
  );
