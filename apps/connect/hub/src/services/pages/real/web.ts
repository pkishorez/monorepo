import { Effect } from 'effect';
import type {
  Bundle,
  BundleFile,
} from '@kestack/connect-cloud-contract/forward';
import type { Cloud } from '../../cloud/contract/index.ts';
import { type Built, type PageAt, PageRefused } from '../contract/index.ts';
import {
  documentOf,
  INLINED_MAX,
  isIntact,
  isScript,
  isStyle,
  type Read,
  type Wanted,
  wantedBy,
} from './document.ts';

const refused = (why: string) => new PageRefused({ why });

const documentCache = new Map<string, string>();

const keyOf = (at: PageAt, bundle: Bundle) =>
  JSON.stringify([
    at.account,
    at.plugin,
    bundle.version,
    bundle.entry,
    bundle.files.map(({ path, sha256 }) => [path, sha256]),
  ]);

const urlOfDocument = (html: string) =>
  URL.createObjectURL(new Blob([html], { type: 'text/html' }));

export const builtOver = (cloud: Cloud['Service'], connect: string) => {
  const readOf =
    (at: PageAt) =>
    (file: BundleFile): Effect.Effect<Read, PageRefused> =>
      cloud.bundleFile(at, file).pipe(
        Effect.mapError(({ reason }) => refused(reason)),
        Effect.flatMap((bytes) =>
          Effect.flatMap(
            Effect.promise(() => isIntact(file, bytes)),
            (intact) =>
              intact
                ? Effect.succeed({
                    file,
                    text: new TextDecoder().decode(bytes),
                  })
                : Effect.fail(
                    refused(
                      `${at.plugin} changed while it downloaded. Try again.`,
                    ),
                  ),
          ),
        ),
      );

  const wantedOf = (
    at: PageAt,
    bundle: Bundle,
  ): Effect.Effect<Wanted, PageRefused> => {
    const entry = bundle.files.find(({ path }) => path === bundle.entry);
    if (entry === undefined)
      return Effect.fail(refused(`${at.plugin} lists no ${bundle.entry}.`));
    if (isScript(entry.path))
      return Effect.succeed({
        styles: bundle.files
          .map(({ path }) => path)
          .filter((path) => isStyle(path)),
        scripts: [entry.path],
      });
    return Effect.map(readOf(at)(entry), ({ text }) =>
      wantedBy(entry.path, text),
    );
  };

  const filesOf = (
    at: PageAt,
    bundle: Bundle,
    paths: ReadonlyArray<string>,
  ): Effect.Effect<ReadonlyArray<BundleFile>, PageRefused> => {
    const files = paths.map((path) =>
      bundle.files.find((file) => file.path === path),
    );
    return files.every((file) => file !== undefined)
      ? Effect.succeed(files)
      : Effect.fail(
          refused(`${at.plugin}’s page needs a file it didn’t list.`),
        );
  };

  return (at: PageAt): Effect.Effect<Built, PageRefused> =>
    Effect.gen(function* () {
      const bundle = yield* cloud
        .bundle(at)
        .pipe(Effect.mapError(({ reason }) => refused(reason)));
      const key = keyOf(at, bundle);
      const cached = documentCache.get(key);
      if (cached !== undefined) return { url: cached, version: bundle.version };
      const wanted = yield* wantedOf(at, bundle);
      if (wanted.scripts.length === 0)
        return yield* refused(`${at.plugin} has no code to run in a page.`);
      const styles = yield* filesOf(at, bundle, wanted.styles);
      const scripts = yield* filesOf(at, bundle, wanted.scripts);
      const size = [...styles, ...scripts].reduce(
        (sum, file) => sum + file.size,
        0,
      );
      if (size > INLINED_MAX)
        return yield* refused(`${at.plugin}’s page is too big to open here.`);
      const read = readOf(at);
      const url = urlOfDocument(
        documentOf(
          connect,
          bundle,
          yield* Effect.forEach(styles, read, { concurrency: 4 }),
          yield* Effect.forEach(scripts, read, { concurrency: 4 }),
        ),
      );
      documentCache.set(key, url);
      return { url, version: bundle.version };
    });
};
