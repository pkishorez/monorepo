#!/usr/bin/env node
import { exec } from 'node:child_process';
import { createRequire } from 'node:module';
import { Config, Effect, References } from 'effect';
import { Command, Flag } from 'effect/cli';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { devtoolsUrl, makeDevtoolsServer } from '../server/index.js';
import { kabukiCommand } from './kabuki/index.js';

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

const whoAnswers = (url: string) =>
  Effect.promise(() =>
    fetch(`${url}/health`, { signal: AbortSignal.timeout(1000) }).then(
      (response) =>
        response.json().then(
          (health: { readonly name?: string } | null) =>
            health?.name ?? 'other',
          () => 'other',
        ),
      () => null,
    ),
  );

const command = Command.make(
  'devtools',
  { port, open },
  Effect.fn(function* ({ port, open }) {
    const url = devtoolsUrl(port);
    const there = yield* whoAnswers(url);
    if (there === 'devtools') {
      console.log(`devtools is already running on ${url}`);
      if (open) openInBrowser(url);
      return;
    }
    if (there !== null) {
      console.error(
        `Something else answers on ${url}. Stop it, or start DevTools with --port.`,
      );
      process.exitCode = 1;
      return;
    }

    yield* Effect.gen(function* () {
      console.log(`devtools running on ${url}`);
      console.log(`open: ${url}`);
      if (open) openInBrowser(url);
      yield* Effect.never;
    }).pipe(Effect.provide(makeDevtoolsServer({ port, version: VERSION })));
  }),
).pipe(
  Command.withDescription(
    'Run the DevTools Server on loopback: the app, its RPC, Kabuki Sessions and MCP',
  ),
  Command.withSubcommands([kabukiCommand(port)]),
);

command.pipe(
  Command.run({ version: VERSION }),
  Effect.provide(NodeServices.layer),
  Effect.provideService(References.MinimumLogLevel, 'None'),
  NodeRuntime.runMain,
);
