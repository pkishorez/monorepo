import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { PluginLinks } from '@kestack/connect/plugin/ui';
import { Store } from '@kestack/std-toolkit/replica';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  CodeReplica,
  droppedKeys,
  liveKeysOf,
  type CodeShape,
} from './shared/index.ts';

export const workers: WorkersOf<typeof CodeShape> = {
  prune: {
    run: (self) =>
      Effect.gen(function* () {
        const links = yield* PluginLinks;
        const store = yield* Store;
        yield* Stream.runForEach(
          links
            .instances(CodePlugin.name)
            .pipe(Stream.filter(({ live }) => live)),
          (now) =>
            Effect.gen(function* () {
              const saved = (yield* store.list)
                .filter(({ replica }) => replica === CodeReplica.name)
                .map(({ key }) => key);
              const keys = droppedKeys(saved, liveKeysOf(now));
              if (keys.length === 0) return;
              yield* Effect.forEach(
                keys,
                (key) => store.remove(CodeReplica, key),
                { discard: true },
              );
              yield* self.send({ _tag: 'Dropped', keys });
            }).pipe(Effect.ignore),
        );
      }),
  },
};
