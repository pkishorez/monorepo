import { Effect, Layer, Option, Stream } from 'effect';
import { PluginLinks } from '@kestack/connect/plugin';
import type { SelfOf } from '@kestack/kabuki/types';
import { Reach } from '../../../../../../services/reach/contract/index.ts';
import {
  linksOf,
  type PluginShape,
  releaseOf,
  sameLinks,
} from '../../../logic/shared/index.ts';

export const pluginLinksLayer = (self: SelfOf<typeof PluginShape>) =>
  Layer.effect(
    PluginLinks,
    Effect.gen(function* () {
      const reach = yield* Reach;
      const models = Stream.concat(
        Stream.fromEffect(Effect.map(self.get, ({ model }) => model)),
        Stream.map(self.changes, ({ model }) => model),
      );
      return PluginLinks.of({
        computers: (plugin) =>
          models.pipe(
            Stream.map((model) => linksOf(model, plugin)),
            Stream.changesWith(sameLinks),
          ),
        protocol: (plugin, computer) =>
          Layer.unwrap(
            models.pipe(
              Stream.map((model) => releaseOf(model, plugin, computer)),
              Stream.filter((found) => found !== null),
              Stream.runHead,
              Effect.flatMap((found) =>
                Option.isSome(found) && found.value !== null
                  ? Effect.succeed(
                      reach.plugin(
                        {
                          id: found.value.row.id,
                          url: found.value.row.url ?? '',
                          key: found.value.row.key,
                        },
                        plugin,
                        found.value.hash,
                      ),
                    )
                  : Effect.never,
              ),
            ),
          ),
      });
    }),
  );
