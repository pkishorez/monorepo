import { Effect, Schedule, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Host } from '../../../../services/host/contract/index.js';
import { Plugins } from '../../../../services/plugins/contract/index.js';
import type { PluginShape } from './shared/index.js';

type Self = SelfOf<typeof PluginShape>;

const HOST_AGAIN = Schedule.min([
  Schedule.exponential('200 millis'),
  Schedule.spaced('10 seconds'),
]);

const run = (self: Self) =>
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

const host = (self: Self) =>
  Effect.gen(function* () {
    const api = yield* Host;
    const { model } = yield* self.get;
    yield* api
      .answer(model.home.host, {
        self: Effect.map(self.get, ({ props }) => ({
          computer: props.computer,
          plugin: { name: model.name, hash: model.release.hash },
        })),
        directory: Stream.concat(
          Stream.fromEffect(self.get),
          self.changes,
        ).pipe(
          Stream.map(({ props }) => props.directory),
          Stream.changes,
        ),
      })
      .pipe(
        Effect.tapError((failed) =>
          Effect.logWarning(`${failed.message}; trying again`),
        ),
        Effect.retry(HOST_AGAIN),
        Effect.orDie,
      );
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof PluginShape> = {
  run: {
    while: ({ state }) => state._tag !== 'Failed',
    run,
  },
  host: {
    while: ({ state }) => state._tag !== 'Failed',
    run: host,
  },
};
