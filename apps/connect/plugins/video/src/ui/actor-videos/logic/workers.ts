import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { ConnectUiHost } from '@kestack/connect-plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import {
  droppedKeys,
  liveKeysOf,
  VideoReplica,
  type VideosShape,
} from './shared/index.ts';

export const workers: WorkersOf<typeof VideosShape> = {
  prune: {
    run: (self) =>
      Effect.gen(function* () {
        const ui = yield* ConnectUiHost;
        const store = yield* Store;
        yield* Stream.runForEach(
          ui.instances.pipe(Stream.filter(({ live }) => live)),
          (now) =>
            Effect.gen(function* () {
              const saved = (yield* store.list)
                .filter(({ replica }) => replica === VideoReplica.name)
                .map(({ key }) => key);
              const keys = droppedKeys(saved, liveKeysOf(now));
              if (keys.length === 0) return;
              yield* Effect.forEach(
                keys,
                (key) => store.remove(VideoReplica, key),
                { discard: true },
              );
              yield* self.send({ _tag: 'Dropped', keys });
            }).pipe(Effect.ignore),
        );
      }),
  },
};
