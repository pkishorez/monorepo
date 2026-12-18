import path from 'node:path';
import { Effect, Option, Stream } from 'effect';
import { Argument, Command, Flag } from 'effect/cli';
import { sizes } from '../../server/rpc/contract/index.js';
import { devtoolsUrl } from '../../server/index.js';
import { saveShots } from './shots.js';

const shots = Flag.String('shots').pipe(
  Flag.withDescription('The folder the pictures are saved in'),
  Flag.withOptionalValue('.shots'),
);

const story = Flag.String('story').pipe(
  Flag.withDescription(
    'Only this Story and the ones after it, by its id or a part of it; every Story when absent',
  ),
  Flag.optional,
);

const size = Flag.Literals('size', sizes).pipe(
  Flag.withDescription('Only this size; both when absent'),
  Flag.optional,
);

const scale = Flag.ChoiceWithValue('scale', [
  ['1', 1],
  ['2', 2],
]).pipe(
  Flag.withDescription(
    'How sharp the pictures are: 2 has twice the pixels each way; when absent, 2 for mobile and 1 for desktop',
  ),
  Flag.optional,
);

const atOnce = Flag.Int('tabs').pipe(
  Flag.withDescription(
    'How many tabs take pictures at once; as many as this machine is good for when absent',
  ),
  Flag.filter(
    (tabs) => tabs >= 1,
    () => 'a number from 1 up',
  ),
  Flag.optional,
);

const app = Argument.String('url').pipe(
  Argument.withDescription(
    'Where the Kabuki app runs on its dev server, in fake mode',
  ),
);

export const kabukiCommand = (port: Flag.Flag<number>) =>
  Command.make(
    'kabuki',
    { app, shots, story, size, scale, atOnce, port },
    Effect.fn(
      function* ({ app, shots, story, size, scale, atOnce, port }) {
        const started = Date.now();
        const folder = path.resolve(shots);
        let pictures = 0;
        let missed = 0;
        yield* saveShots(devtoolsUrl(port), {
          url: app,
          folder,
          atOnce: Option.getOrNull(atOnce),
          sizes: Option.match(size, {
            onNone: () => sizes,
            onSome: (one) => [one],
          }),
          story: Option.getOrNull(story),
          scale: Option.getOrNull(scale),
        }).pipe(
          Stream.runForEach((happened) =>
            Effect.sync(() => {
              if (happened._tag === 'Taken') pictures++;
              if (happened._tag !== 'Missed') return;
              missed++;
              const { size, story, run } = happened;
              console.error(`✗ ${size} ${story}\n  ${run.failure ?? ''}`);
            }),
          ),
        );
        const seconds = ((Date.now() - started) / 1000).toFixed(1);
        console.log(`${pictures} pictures in ${folder}, ${seconds}s`);
        if (missed > 0) process.exitCode = 1;
      },
      Effect.catchTag('ShotsError', ({ message }) =>
        Effect.sync(() => {
          console.error(message);
          process.exitCode = 1;
        }),
      ),
    ),
  ).pipe(
    Command.withDescription(
      'Plays every Story of a running Kabuki app, through the DevTools Server, and saves a picture of each',
    ),
  );
