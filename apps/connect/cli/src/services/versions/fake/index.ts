import { Effect, Layer, Schema } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Versions } from '../contract/index.js';

export const VersionsState = Schema.Struct({});

export const versions = Fake.make({
  name: 'versions',
  state: VersionsState,
  initial: {},
  controls: {},
  layer: () =>
    Layer.succeed(
      Versions,
      Versions.of({
        fetch: (_, version) =>
          Effect.succeed(`/fake/cache/packages/${version.hash}`),
        prune: () => Effect.succeed([]),
      }),
    ),
});
