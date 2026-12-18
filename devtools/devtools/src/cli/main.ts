#!/usr/bin/env node
import { exec } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Config, Effect, Option, References, Stream } from 'effect';
import { Argument, Command, Flag } from 'effect/cli';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { makeDevtoolsServer, sizes } from '../server/index.js';
import { saveShots } from './shots.js';

const HOST = '127.0.0.1';
const { version: VERSION } = createRequire(import.meta.url)(
  '../../package.json',
) as { version: string };

const openInBrowser = (url: string) => {
  const opener =
    process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'start ""'
        : 'xdg-open';
  exec(`${opener} ${JSON.stringify(url)}`, () => {});
};

const port = Flag.Int('port').pipe(
  Flag.withAlias('p'),
  Flag.withDescription('Port the DevTools Server listens on'),
  Flag.withFallbackConfig(Config.Int('DEVTOOLS_PORT')),
  Flag.withDefault(14400),
);

const open = Flag.Boolean('open').pipe(
  Flag.withDescription('Open DevTools in your default browser'),
  Flag.withDefault(false),
);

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

const kabuki = Command.make(
  'kabuki',
  { app, shots, story, size, scale, atOnce, port },
  Effect.fn(
    function* ({ app, shots, story, size, scale, atOnce, port }) {
      const started = Date.now();
      const folder = path.resolve(shots);
      let pictures = 0;
      let missed = 0;
      yield* saveShots(`http://${HOST}:${port}`, {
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

const whoAnswers = (url: string) =>
  Effect.promise(() =>
    fetch(`${url}/health`, { signal: AbortSignal.timeout(1000) }).then(
      async (response) =>
        ((await response.json()) as { readonly name?: string }).name ?? 'other',
      () => null,
    ),
  );

const command = Command.make(
  'devtools',
  { port, open },
  Effect.fn(function* ({ port, open }) {
    const devtoolsUrl = `http://${HOST}:${port}`;
    const there = yield* whoAnswers(devtoolsUrl);
    if (there === 'devtools') {
      console.log(`devtools is already running on ${devtoolsUrl}`);
      if (open) openInBrowser(devtoolsUrl);
      return;
    }
    if (there !== null) {
      console.error(
        `Something else answers on ${devtoolsUrl}. Stop it, or start DevTools with --port.`,
      );
      process.exitCode = 1;
      return;
    }

    yield* Effect.gen(function* () {
      console.log(`devtools running on ${devtoolsUrl}`);
      console.log(`open: ${devtoolsUrl}`);
      if (open) openInBrowser(devtoolsUrl);
      yield* Effect.never;
    }).pipe(Effect.provide(makeDevtoolsServer({ port, version: VERSION })));
  }),
).pipe(
  Command.withDescription(
    'Run the DevTools Server on loopback: the app, its RPC, Kabuki Sessions and MCP',
  ),
  Command.withSubcommands([kabuki]),
);

command.pipe(
  Command.run({ version: VERSION }),
  Effect.provide(NodeServices.layer),
  Effect.provideService(References.MinimumLogLevel, 'None'),
  NodeRuntime.runMain,
);
