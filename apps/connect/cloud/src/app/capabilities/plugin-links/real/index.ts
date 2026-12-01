import { Effect, Layer, Option, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { Navigation } from '@kestack/kabuki/routing';
import { PluginLinks } from '@kestack/connect/plugin/ui';
import { Reach } from '../../../../services/reach/contract/index.ts';
import {
  type Device,
  instancesFor,
  releaseOf,
  router,
  sameInstances,
  savedOf,
} from '../../../logic/shared/index.ts';

export const pluginLinksLayer = (self: SelfOf<typeof Device>) =>
  Layer.effect(
    PluginLinks,
    Effect.gen(function* () {
      const reach = yield* Reach;
      const navigation = yield* Navigation;
      const saved = Stream.concat(
        Stream.fromEffect(self.get),
        self.changes,
      ).pipe(Stream.map(savedOf));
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
        home: navigation.replace(router.Home()),
        status: (plugin, at) =>
          navigation.push(
            router.Status({ id: at.computer, plugin, instance: at.name }),
          ),
      });
    }),
  );
