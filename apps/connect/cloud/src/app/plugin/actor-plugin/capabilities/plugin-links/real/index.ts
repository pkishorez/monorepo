import { Effect, Layer, Option, Stream } from 'effect';
import { PluginLinks } from '@kestack/connect/plugin';
import type { SelfOf } from '@kestack/kabuki/types';
import { Reach } from '../../../../../../services/reach/contract/index.ts';
import {
  instancesFor,
  type PluginShape,
  releaseOf,
  sameInstances,
} from '../../../logic/shared/index.ts';

export const pluginLinksLayer = (self: SelfOf<typeof PluginShape>) =>
  Layer.effect(
    PluginLinks,
    Effect.gen(function* () {
      const reach = yield* Reach;
      const saved = Stream.concat(
        Stream.fromEffect(self.get),
        self.changes,
      ).pipe(Stream.map(({ data }) => data.saved.value));
      return PluginLinks.of({
        instances: (plugin) =>
          saved.pipe(
            Stream.map((now) => instancesFor(now, plugin)),
            Stream.filter((now) => now !== null),
            Stream.changesWith(sameInstances),
          ),
        protocol: (plugin, at) =>
          Layer.unwrap(
            saved.pipe(
              Stream.map((now) => releaseOf(now, plugin, at)),
              Stream.filter((found) => found !== null),
              Stream.runHead,
              Effect.flatMap((found) =>
                Option.isSome(found) && found.value !== null
                  ? Effect.succeed(
                      reach.plugin(
                        {
                          id: found.value.computer.id,
                          url: found.value.computer.url ?? '',
                          key: found.value.computer.key,
                        },
                        { plugin, name: at.name, hash: found.value.hash },
                      ),
                    )
                  : Effect.never,
              ),
            ),
          ),
      });
    }),
  );
