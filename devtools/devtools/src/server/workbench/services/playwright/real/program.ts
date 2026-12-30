import { existsSync } from 'node:fs';
import { release } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Downloads } from '@kestack/cli-platform';
import type { Wanted } from '@kestack/cli-platform';
import { CliPlatform } from '@kestack/cli-platform/node';
import type { BrowserKind } from '../../../rpc/workbench/contract/index.js';
import { PlaywrightFailed } from '../contract/index.js';

const CHROME = '156.0.8078.4';

const CHROME_SHA256: Readonly<Record<string, string>> = {
  arm64: '987d2f8499c87d21676f78178550cfcbfb1bb53786821e2cff46c5a7e99b58be',
  x64: '4e75da96830224185ddddc80012ad3732d6a29a4f92bac728c84c8e8ebd66c34',
};

const CHROME_NAME = 'Google Chrome for Testing';

const WEBKIT = '2413';

const WEBKIT_SHA256: Readonly<Record<string, string>> = {
  'mac-26-arm64':
    '33342756fbc4a5252ba0d0ca3a8d98fd6ede82f4abad7bdef6b3196b3832cecf',
  'mac-26': 'ab42a5d279a4c283edee710c8d0211b6315ed24739e98ce62d14fc4387fc50b5',
  'mac-15-arm64':
    '2f8f07eee3a47d32d04631d8c1ee6eb45897634541bb374aedc33aff67bd770b',
  'mac-15': '2fc8ce6c7db5b61c428028486ff1976c68174913d6ab1df33e59fc7a995148b7',
};

const DARWIN_OF_MACOS_15 = 24;

const ONLY_ON_A_MAC = 'DevTools opens browsers on a Mac only, for now.';

const UNUSED = '30 days';

interface Program {
  readonly wanted: Wanted;
  readonly binary: string;
}

const chrome = (): Program | string => {
  const sha256 = CHROME_SHA256[process.arch];
  if (sha256 === undefined) return ONLY_ON_A_MAC;
  const folder = `chrome-mac-${process.arch}`;
  return {
    wanted: {
      name: `chrome-${CHROME}`,
      url: `https://cdn.playwright.dev/builds/cft/${CHROME}/mac-${process.arch}/${folder}.zip`,
      sha256,
    },
    binary: join(folder, `${CHROME_NAME}.app`, 'Contents/MacOS', CHROME_NAME),
  };
};

const safari = (): Program | string => {
  const darwin = Number.parseInt(release(), 10);
  if (darwin < DARWIN_OF_MACOS_15) return 'Safari needs macOS 15 or later.';
  const system = darwin === DARWIN_OF_MACOS_15 ? 'mac-15' : 'mac-26';
  const build = process.arch === 'arm64' ? `${system}-arm64` : system;
  return {
    wanted: {
      name: `webkit-${WEBKIT}`,
      url: `https://cdn.playwright.dev/builds/webkit/${WEBKIT}/webkit-${build}.zip`,
      sha256: WEBKIT_SHA256[build] ?? '',
    },
    binary: 'pw_run.sh',
  };
};

const PROGRAMS: Readonly<Record<BrowserKind, () => Program | string>> = {
  Chrome: chrome,
  Safari: safari,
};

const programFor = (kind: BrowserKind) =>
  process.platform === 'darwin' ? PROGRAMS[kind]() : ONLY_ON_A_MAC;

const downloadsLayer = Layer.suspend(() =>
  CliPlatform.layer({ app: 'devtools', environment: 'browsers' }),
);

const programCache = new Map<BrowserKind, string>();

const cachedProgram = (kind: BrowserKind) => {
  const path = programCache.get(kind);
  return path !== undefined && existsSync(path) ? path : null;
};

export const isDownloaded = (kind: BrowserKind) =>
  Effect.gen(function* () {
    const program = programFor(kind);
    if (typeof program === 'string' || cachedProgram(kind) !== null)
      return true;
    const kept = yield* (yield* Downloads).list;
    return kept.some(({ sha256 }) => sha256 === program.wanted.sha256);
  }).pipe(
    Effect.provide(downloadsLayer),
    Effect.orElseSucceed(() => false),
  );

export const download = (kind: BrowserKind) =>
  Effect.suspend(() => {
    const cached = cachedProgram(kind);
    if (cached !== null) return Effect.succeed(cached);
    const program = programFor(kind);
    if (typeof program === 'string')
      return Effect.fail(new PlaywrightFailed({ message: program }));
    return Effect.gen(function* () {
      const downloads = yield* Downloads;
      const folder = yield* downloads.getUnpacked(program.wanted);
      yield* Effect.ignore(downloads.cleanUp({ unusedFor: UNUSED }));
      const binary = join(folder, program.binary);
      if (existsSync(binary)) programCache.set(kind, binary);
      return binary;
    }).pipe(
      Effect.provide(downloadsLayer),
      Effect.mapError(({ message }) => new PlaywrightFailed({ message })),
    );
  });
