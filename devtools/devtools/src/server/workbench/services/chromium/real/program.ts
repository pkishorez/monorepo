import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Downloads } from '@kestack/cli-platform';
import type { Wanted } from '@kestack/cli-platform';
import { CliPlatform } from '@kestack/cli-platform/node';
import { ChromiumFailed } from '../contract/index.js';

const VERSION = '156.0.8078.4';

const SHA256: Readonly<Record<string, string>> = {
  arm64: '987d2f8499c87d21676f78178550cfcbfb1bb53786821e2cff46c5a7e99b58be',
  x64: '4e75da96830224185ddddc80012ad3732d6a29a4f92bac728c84c8e8ebd66c34',
};

const NAME = 'Google Chrome for Testing';

const UNUSED = '30 days';

const wanted: Wanted | null =
  process.platform === 'darwin' && SHA256[process.arch] !== undefined
    ? {
        name: `chrome-${VERSION}`,
        url: `https://cdn.playwright.dev/builds/cft/${VERSION}/mac-${process.arch}/chrome-mac-${process.arch}.zip`,
        sha256: SHA256[process.arch] ?? '',
      }
    : null;

const downloadsLayer = Layer.suspend(() =>
  CliPlatform.layer({ app: 'devtools', environment: 'browsers' }),
);

export const isDownloaded =
  wanted === null
    ? Effect.succeed(true)
    : Effect.gen(function* () {
        const kept = yield* (yield* Downloads).list;
        return kept.some(({ sha256 }) => sha256 === wanted.sha256);
      }).pipe(
        Effect.provide(downloadsLayer),
        Effect.orElseSucceed(() => false),
      );

export const download =
  wanted === null
    ? Effect.fail(
        new ChromiumFailed({
          message: 'DevTools opens browsers on a Mac only, for now.',
        }),
      )
    : Effect.gen(function* () {
        const downloads = yield* Downloads;
        const folder = yield* downloads.getUnpacked(wanted);
        yield* Effect.ignore(downloads.cleanUp({ unusedFor: UNUSED }));
        return join(
          folder,
          `chrome-mac-${process.arch}`,
          `${NAME}.app`,
          'Contents',
          'MacOS',
          NAME,
        );
      }).pipe(
        Effect.provide(downloadsLayer),
        Effect.mapError(({ message }) => new ChromiumFailed({ message })),
      );
