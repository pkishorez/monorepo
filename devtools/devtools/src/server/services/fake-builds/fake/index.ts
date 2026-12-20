import { Deferred, Effect, Layer, Stream } from 'effect';

import { BuildRefused, FakeBuilds, type Kept } from '../contract/index.js';

export const fakeBuilds = (
  apps: Readonly<Record<string, string>>,
): FakeFakeBuilds => {
  const discarded: Array<string> = [];
  const bases: Array<string> = [];
  const kept: Record<string, Kept> = {};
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
    kept,
    layer: Layer.succeed(FakeBuilds)({
      find: (at) => {
        const folder = folderOf(at);
        return folder === undefined
          ? Effect.fail(new BuildRefused({ message: `${at} has no fake.` }))
          : Effect.succeed({ folder, name: apps[folder]! });
      },
      resolve: Effect.succeed,
      build: ({ id, base }) =>
        Stream.unwrap(
          Effect.gen(function* () {
            bases.push(base);
            if (world.held !== null) yield* Deferred.await(world.held);
            if (world.fails !== null)
              return yield* new BuildRefused({ message: world.fails });
            const files = `/builds/${id}`;
            kept[id] = { files, builtAt: bases.length };
            return Stream.make(
              { _tag: 'Output' as const, line: 'building' },
              { _tag: 'Built' as const, files },
            );
          }),
        ),
      built: (id) => Effect.sync(() => kept[id]),
      discard: (id) =>
        Effect.sync(() => {
          discarded.push(id);
          delete kept[id];
        }),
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
  readonly kept: Readonly<Record<string, Kept>>;
  readonly layer: Layer.Layer<FakeBuilds>;
}
