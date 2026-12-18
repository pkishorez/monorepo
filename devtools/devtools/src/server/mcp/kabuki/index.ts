import { isAbsolute } from 'node:path';

import { Effect, Layer, Stream } from 'effect';
import { McpServer } from 'effect/ai';

import { ShotsError, sizes } from '../../rpc/contract/index.js';
import { Shots } from '../../services/shots/contract/index.js';
import { KabukiTools } from './tools.js';

const refused = (message: string) => new ShotsError({ message });

const handlers = KabukiTools.toLayer(
  Effect.gen(function* () {
    const shots = yield* Shots;
    return {
      kabuki_shots: ({ url, folder, story, size, scale }) =>
        Effect.gen(function* () {
          if (!isAbsolute(folder))
            return yield* refused('The folder must be an absolute path.');
          const started = Date.now();
          let taken = 0;
          const missed: Array<string> = [];
          yield* shots
            .take({
              url,
              folder,
              sizes: size === undefined ? sizes : [size],
              story,
              atOnce: undefined,
              scale,
            })
            .pipe(
              Stream.runForEach((happened) =>
                Effect.sync(() => {
                  if (happened._tag === 'Taken') taken++;
                  if (happened._tag === 'Missed')
                    missed.push(
                      `✗ ${happened.size} ${happened.story}: ${happened.run.failure ?? 'no picture'}`,
                    );
                }),
              ),
              Effect.mapError(({ message }) => refused(message)),
            );
          const seconds = ((Date.now() - started) / 1000).toFixed(1);
          return [
            `${taken} pictures in ${folder}, ${seconds}s`,
            ...missed,
          ].join('\n');
        }),
    };
  }),
);

export const kabukiTools = McpServer.toolkit(KabukiTools, {
  content: { kabuki_shots: (text) => [{ type: 'text', text }] },
}).pipe(Layer.provide(handlers));
