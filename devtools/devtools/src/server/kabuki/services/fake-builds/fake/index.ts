import { Deferred, Effect, Layer, Stream } from 'effect';

import { BuildRefused, FakeBuilds } from '../contract/index.js';

export const fakeBuilds = (
  apps: Readonly<Record<string, string>>,
): FakeFakeBuilds => {
  const discarded: Array<string> = [];
  const bases: Array<string> = [];
  const world: {
    fails: string | null;
    held: Deferred.Deferred<void> | null;
  } = { fails: null, held: null };
  const folderOf = (at: string) =>
    Object.keys(apps).find(
      (folder) => at === folder || at.startsWith(`${folder}/`),
    );
  return {
    world,
    discarded,
    bases,
    layer: Layer.succeed(FakeBuilds)({
      find: (at) => {
        const folder = folderOf(at);
        return folder === undefined
          ? Effect.fail(new BuildRefused({ message: `${at} has no fake.` }))
          : Effect.succeed({ folder, name: apps[folder]! });
      },
      resolve: Effect.succeed,
      build: ({ base }) =>
        Stream.unwrap(
          Effect.gen(function* () {
            bases.push(base);
            if (world.held !== null) yield* Deferred.await(world.held);
            if (world.fails !== null)
              return yield* new BuildRefused({ message: world.fails });
            return Stream.make(
              { _tag: 'Output' as const, line: 'building' },
              { _tag: 'Built' as const, files: `/built${base}` },
            );
          }),
        ),
      discard: (files) => Effect.sync(() => void discarded.push(files)),
    }),
  };
};

export interface FakeFakeBuilds {
  readonly world: {
    fails: string | null;
    held: Deferred.Deferred<void> | null;
  };
  readonly discarded: ReadonlyArray<string>;
  readonly bases: ReadonlyArray<string>;
  readonly layer: Layer.Layer<FakeBuilds>;
}
