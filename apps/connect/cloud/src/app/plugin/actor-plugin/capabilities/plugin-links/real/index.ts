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
      const accounts = Stream.concat(
        Stream.fromEffect(self.get),
        self.changes,
      ).pipe(Stream.map(({ model }) => model.account));
      return PluginLinks.of({
        computers: (plugin) =>
          accounts.pipe(
            Stream.map((account) => linksOf(account, plugin)),
            Stream.changesWith(sameLinks),
          ),
        protocol: (plugin, computer) =>
          Layer.unwrap(
            accounts.pipe(
              Stream.map((account) => releaseOf(account, plugin, computer)),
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
