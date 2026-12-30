import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Downloads } from '@kestack/cli-platform';
import { CliPlatform } from '@kestack/cli-platform/node';
import type { BrowserKind } from '../../../rpc/workbench/contract/index.js';
import { PlaywrightFailed } from '../contract/index.js';
import { ONLY_ON_A_MAC } from './kinds/kind.js';
import { KINDS } from './kinds/kinds.js';

const UNUSED = '30 days';

const programFor = (kind: BrowserKind) =>
  process.platform === 'darwin' ? KINDS[kind].program() : ONLY_ON_A_MAC;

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
