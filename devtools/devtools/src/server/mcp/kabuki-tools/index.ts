import { isAbsolute } from 'node:path';

import { Effect, Layer, Stream } from 'effect';
import { McpServer } from 'effect/ai';

import { Kabuki } from '../../kabuki/index.js';
import { ShotsError, type FakeApp } from '../../rpc/contract/index.js';
import { KabukiTools } from './tools.js';

const text = (answer: string) => [{ type: 'text' as const, text: answer }];

const secondsSince = (started: number) =>
  ((Date.now() - started) / 1000).toFixed(1);

const ago = (at: number) => {
  const minutes = Math.round((Date.now() - at) / 60_000);
  if (minutes < 1) return 'just now';
  return minutes < 60
    ? `${minutes} min ago`
    : `${Math.round(minutes / 60)} h ago`;
};

const line = ({ name, url, folder, builtAt }: FakeApp) =>
  `${name}  ${url}\n  ${folder}, built ${ago(builtAt)}`;

const refused = (message: string) => new ShotsError({ message });

const handlers = KabukiTools.toLayer(
  Effect.gen(function* () {
    const { fakeApps } = yield* Kabuki;

    const runningIn = (folder: string) =>
      fakeApps.operations.getFakeApp({ folder }).pipe(
        Effect.mapError(({ message }) =>
          refused(`${message} Start it with kabuki_start_fake_app.`),
        ),
        Effect.flatMap(({ id }) =>
          Effect.fromNullishOr(fakeApps.child('apps', id)),
        ),
        Effect.catchTag('NoSuchElementError', () =>
          Effect.fail(refused('The Fake App stopped.')),
        ),
      );

    return {
      kabuki_start_fake_app: ({ folder }) =>
        Effect.gen(function* () {
          const started = Date.now();
          const events = yield* fakeApps.operations.startFakeApp({ folder });
          const last = yield* Stream.fromQueue(events).pipe(
            Stream.filter((event) => event._tag === 'Started'),
            Stream.runHead,
            Effect.flatMap(Effect.fromOption),
          );
          const { app, built } = last;
          return built
            ? `${app.name} runs at ${app.url}, built in ${secondsSince(started)}s`
            : `${app.name} already runs at ${app.url}, built ${ago(app.builtAt)}. To run newer code, stop it and start it again.`;
        }).pipe(
          Effect.scoped,
          Effect.catchTag(['Stopped', 'NoSuchElementError'], Effect.die),
        ),
      kabuki_stop_fake_app: ({ folder }) =>
        fakeApps.operations.stopFakeApp({ folder }).pipe(
          Effect.map(({ name }) => `${name} stopped.`),
          Effect.catchTag('Stopped', Effect.die),
        ),
      kabuki_get_fake_apps: () =>
        fakeApps.operations.getFakeApps({}).pipe(
          Effect.map((all) =>
            all.length === 0
              ? 'No Fake App is running.'
              : all.map(line).join('\n'),
          ),
          Effect.catchTag('Stopped', Effect.die),
        ),
      kabuki_get_fake_app_stories: ({ folder }) =>
        Effect.gen(function* () {
          const instance = yield* runningIn(folder);
          const stories = yield* instance.operations.getStories({});
          return stories.length === 0
            ? 'The app has no Stories.'
            : stories
                .map(
                  ({ id, name, depth }) =>
                    `${'  '.repeat(depth)}${name}  [${id}]`,
                )
                .join('\n');
        }).pipe(
          Effect.catchTag('Stopped', () =>
            Effect.fail(refused('The Fake App stopped.')),
          ),
        ),
      kabuki_take_shots: ({ folder, ...wanted }) =>
        Effect.gen(function* () {
          if (wanted.saveTo !== undefined && !isAbsolute(wanted.saveTo))
            return yield* refused('saveTo must be an absolute path.');
          const instance = yield* runningIn(folder);
          const { app } = instance.model;
          const started = Date.now();
          const pictures: Array<string> = [];
          const missed: Array<string> = [];
          const events = yield* instance.operations.takeShots(wanted);
          yield* Stream.runForEach(Stream.fromQueue(events), (event) =>
            Effect.sync(() => {
              if (event._tag === 'Taken') pictures.push(event.picture);
              if (event._tag === 'Missed')
                missed.push(
                  `✗ ${event.size} ${event.story}: ${event.run.failure ?? 'no picture'}`,
                );
            }),
          );
          return [
            `${pictures.length} pictures in ${secondsSince(started)}s, of ${app.name} as built ${ago(app.builtAt)}`,
            ...pictures,
            ...missed,
          ].join('\n');
        }).pipe(
          Effect.scoped,
          Effect.catchTag('Stopped', () =>
            Effect.fail(refused('The Fake App stopped.')),
          ),
        ),
    };
  }),
);

export const kabukiTools = McpServer.toolkit(KabukiTools, {
  content: {
    kabuki_start_fake_app: text,
    kabuki_stop_fake_app: text,
    kabuki_get_fake_apps: text,
    kabuki_get_fake_app_stories: text,
    kabuki_take_shots: text,
  },
}).pipe(Layer.provide(handlers));
