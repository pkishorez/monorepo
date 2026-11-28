import { Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Plugins } from '../../../../services/plugins/contract/index.js';
import type { PluginShape } from './shared/index.js';

type PluginSelf = SelfOf<typeof PluginShape>;

const run = (self: PluginSelf) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const { model } = yield* self.get;
    yield* Effect.log(
      `Starting ${model.name} ${model.release.hash.slice(0, 12)}`,
    );
    yield* plugins
      .start({ name: model.name, release: model.release, ...model.home })
      .pipe(
        Stream.runForEach((event) => {
          switch (event._tag) {
            case 'Downloaded':
              return self.send({ _tag: 'PluginDownloaded' });
            case 'Step':
              return self.send({ _tag: 'PluginStep', step: event.step });
            case 'Ready':
              return Effect.andThen(
                Effect.log(`${model.name} is ready`),
                self.send({ _tag: 'PluginReady' }),
              );
            case 'Failed':
              return Effect.andThen(
                Effect.logWarning(`${model.name} failed: ${event.why}`),
                self.send({
                  _tag: 'PluginFailed',
                  why: event.why,
                  log: [...event.log],
                }),
              );
          }
        }),
      );
  });

export const workers: WorkersOf<typeof PluginShape> = {
  run: {
    while: ({ state }) => state._tag !== 'Failed',
    run,
  },
};
