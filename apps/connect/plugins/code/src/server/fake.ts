import { type Duration, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { CodePlugin, type Harness } from '../plugin.ts';
import { serveCode } from './serve.ts';
import {
  FAKE_FOLDERS,
  type FakeFolders,
  fakeDisk,
} from './services/disk/fake/index.ts';
import { type FakeGit, fakeGit } from './services/git/fake/index.ts';
import { fakeHarnesses } from './services/harnesses/fake/index.ts';
import { Harnesses } from './services/harnesses/contract/index.ts';
import { seedLongSession } from './services/store/fake/index.ts';

export { fakeGit } from './services/git/fake/index.ts';
export { LONG_SESSION } from './services/store/fake/index.ts';

const LINGER = '2 seconds';

export const fakeEdges = (options: FakeOptions = {}) =>
  Layer.mergeAll(
    fakeHarnesses(options.linger ?? LINGER, options.signedOut ?? ['codex']),
    fakeDisk(
      (options.installed ?? ['claude', 'codex']).map(
        (harness) => Harnesses.COMMANDS[harness],
      ),
      options.folders ?? FAKE_FOLDERS,
    ),
    (options.git ?? fakeGit()).layer,
  );

export const fakeServerWith = (options: FakeOptions = {}) =>
  Plugin.server(
    CodePlugin,
    serveCode(fakeEdges(options), (store) =>
      options.long === undefined
        ? Effect.void
        : seedLongSession(store, options.long),
    ),
  );

export const fakeServer = fakeServerWith();

export interface FakeOptions {
  readonly installed?: ReadonlyArray<Harness>;
  readonly signedOut?: ReadonlyArray<Harness>;
  readonly linger?: Duration.Input;
  readonly folders?: FakeFolders;
  readonly git?: FakeGit;
  readonly long?: number;
}

export type { FakeRepo } from './services/git/fake/index.ts';
