import { type Duration, Effect, Layer } from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { Plugin } from '@kestack/connect-plugin';
import { CodePlugin, type Harness } from '../contract/index.ts';
import { seedLongSession } from './db/index.ts';
import { serveCode } from './serve.ts';
import type { Disk } from './services/disk/contract/index.ts';
import {
  diskInMemory,
  FAKE_FOLDERS,
  type FakeFolders,
} from './services/disk/memory/index.ts';
import {
  FAKE_REPOS,
  type FakeRepo,
  git,
  reposOf,
} from './services/git/fake/index.ts';
import type { Git } from './services/git/contract/index.ts';
import type { Harnesses } from './services/harnesses/contract/index.ts';
import { fakePrograms, harnesses } from './services/harnesses/fake/index.ts';
import { HarnessesReal } from './services/harnesses/real/index.ts';

export { LONG_SESSION } from './db/index.ts';
export { FAKE_REPOS, type FakeRepo } from './services/git/fake/index.ts';

const LINGER = '2 seconds';

export interface FakeOptions {
  readonly installed?: ReadonlyArray<Harness>;
  readonly signedOut?: ReadonlyArray<Harness>;
  readonly linger?: Duration.Input;
  readonly folders?: FakeFolders;
  readonly git?: ReadonlyArray<FakeRepo>;
  readonly long?: number;
}

export const fakeWorld = (options: FakeOptions = {}) =>
  FakeWorld.make([harnesses, git], {
    start: {
      'code.harnesses': {
        installed: options.installed ?? ['claude', 'codex'],
        signedOut: options.signedOut ?? ['codex'],
      },
      'code.git': reposOf(options.git ?? FAKE_REPOS),
    },
  });

const programsOn = (disk: Layer.Layer<Disk>, linger: Duration.Input) =>
  HarnessesReal.pipe(Layer.provide(Layer.merge(fakePrograms(linger), disk)));

const longSession = (long: number | undefined) =>
  long === undefined ? Effect.void : seedLongSession(long);

export const fakeServices = (
  options: FakeOptions = {},
  world = fakeWorld(options),
) => {
  const disk = diskInMemory(options.folders ?? FAKE_FOLDERS);
  const programs = programsOn(disk, options.linger ?? LINGER);
  return Layer.merge(world.layer.pipe(Layer.provide(programs)), disk);
};

export const fakeServerWith = (options: FakeOptions = {}) =>
  Plugin.server(
    CodePlugin,
    serveCode(fakeServices(options), longSession(options.long)),
  );

export const fakeServer = fakeServerWith();

const disk = diskInMemory(FAKE_FOLDERS);

const programs = programsOn(disk, LINGER);

export const fakes = [
  Fake.make({
    ...harnesses,
    layer: (state) => harnesses.layer(state).pipe(Layer.provide(programs)),
  }),
  git,
] as const;

export const fakeServerOver = (
  services: Layer.Layer<Harnesses | Git>,
  options: Pick<FakeOptions, 'long'> = {},
) =>
  Plugin.server(
    CodePlugin,
    serveCode(Layer.merge(services, disk), longSession(options.long)),
  );
