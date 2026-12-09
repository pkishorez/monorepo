import { Effect, Layer, Schema } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Packages } from '../contract/index.js';

export const PackagesState = Schema.Struct({});

export const packages = Fake.make({
  name: 'packages',
  state: PackagesState,
  initial: {},
  controls: {},
  layer: () =>
    Layer.succeed(
      Packages,
      Packages.of({
        package: (_, release) =>
          Effect.succeed(`/fake/cache/packages/${release.hash}`),
        prune: () => Effect.succeed([]),
      }),
    ),
});
