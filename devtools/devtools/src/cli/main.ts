#!/usr/bin/env node
import { exec } from 'node:child_process';
import { createRequire } from 'node:module';
import { Config, Effect, Option, References } from 'effect';
import { Argument, Command, Flag } from 'effect/cli';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import {
  devtoolsUrl,
  makeDevtoolsServer,
  startRefusal,
} from '../server/index.js';
import { playScenarios } from './scenarios.js';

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

const token = Flag.String('token').pipe(
  Flag.withDescription(
    'The token every Kabuki Session must dial with; needed with --host',
  ),
  Flag.withFallbackConfig(Config.String('DEVTOOLS_TOKEN')),
  Flag.optional,
);

const host = Flag.String('host').pipe(
  Flag.withDescription(
    'Another Host DevTools is reached at, such as a tunnel; it serves only /kabuki/connect there. Repeat it, or give a comma list, or set DEVTOOLS_HOSTS',
  ),
  Flag.atLeast(0),
);

const origin = Flag.String('origin').pipe(
  Flag.withDescription(
    'Another origin whose pages may dial DevTools with no token, such as https://*.example.com; pages on this computer always may. Repeat it, or give a comma list, or set DEVTOOLS_ORIGINS',
  ),
  Flag.atLeast(0),
);

const evaluate = Flag.Boolean('evaluate').pipe(
  Flag.withDescription(
    'Run code in a page for js_eval and the Console; --no-evaluate refuses it',
  ),
  Flag.withDefault(true),
);

const listed = (given: ReadonlyArray<string>, name: string) =>
  Effect.map(Config.String(name).pipe(Config.withDefault('')), (fromEnv) =>
    (given.length > 0 ? given : [fromEnv])
      .flatMap((one) => one.split(','))
      .map((one) => one.trim())
      .filter((one) => one !== ''),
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
  { port, open, token, host, origin, evaluate },
  Effect.fn(function* ({ port, open, token, host, origin, evaluate }) {
    const url = devtoolsUrl(port);
    const given = Option.getOrUndefined(token);
    const hosts = yield* listed(host, 'DEVTOOLS_HOSTS');
    const pageOrigins = yield* listed(origin, 'DEVTOOLS_ORIGINS');
    const refusal = startRefusal({ hosts, token: given });
    if (refusal !== null) {
      console.error(refusal);
      process.exitCode = 1;
      return;
    }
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
    }).pipe(
      Effect.provide(
        makeDevtoolsServer({
          port,
          version: VERSION,
          token: given,
          hosts,
          pageOrigins,
          evaluate,
        }),
      ),
    );
  }),
).pipe(
  Command.withDescription(
    'Run the DevTools Server on loopback: the app, Kabuki Sessions and MCP',
  ),
);

const scenarios = Command.make(
  'scenarios',
  {
    port,
    rebuild: Flag.Boolean('rebuild').pipe(
      Flag.withDescription(
        'Build and start every app from nothing, even when no code changed',
      ),
      Flag.withDefault(false),
    ),
    clean: Flag.Boolean('clean').pipe(
      Flag.withDescription(
        'Play them one after another, each with its Setups played for it alone',
      ),
      Flag.withDefault(false),
    ),
    keepOpen: Flag.Boolean('keep-open').pipe(
      Flag.withDescription(
        'Leave every app, Instance and browser they opened running, to look at',
      ),
      Flag.withDefault(false),
    ),
    names: Argument.String('scenario').pipe(Argument.atLeast(0)),
  },
  Effect.fn(function* ({ port, rebuild, clean, keepOpen, names }) {
    const passed = yield* playScenarios({
      devtools: devtoolsUrl(port),
      folder: process.cwd(),
      names,
      rebuild,
      clean,
      keepOpen,
    });
    if (!passed) process.exitCode = 1;
  }),
).pipe(
  Command.withDescription(
    'Play the Scenarios of this worktree in the DevTools that runs: all of them, or the groups and Scenarios named',
  ),
);

command.pipe(
  Command.withSubcommands([scenarios]),
  Command.run({ version: VERSION }),
  Effect.provide(NodeServices.layer),
  Effect.provideService(References.MinimumLogLevel, 'None'),
  NodeRuntime.runMain,
);
