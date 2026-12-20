import { fileURLToPath } from 'node:url';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { Console, Effect, Layer, References } from 'effect';
import { Command, Flag } from 'effect/cli';
import { CliPlatform } from '@kestack/cli-platform/node';
import manifest from '../package.json' with { type: 'json' };
import { accountsLayer } from './accounts.ts';
import { background } from './background.ts';
import { connect, signedIn, status, stop } from './commands/index.ts';
import { environmentNamed } from './environment.ts';
import type { Environment } from './environment.ts';
import { cloudLayer } from './services/cloud/real/index.ts';

const env = Flag.String('env').pipe(
  Flag.withDefault('production'),
  Flag.withDescription('Which Connect: production, staging, pr173 or local'),
);

const servicesOf = ({ name, cloud, auth }: Environment) =>
  cloudLayer(cloud).pipe(
    Layer.provideMerge(accountsLayer({ auth, version: manifest.version })),
    Layer.provideMerge(
      CliPlatform.layer({ app: 'connect', environment: name }),
    ),
  );

const told = ({ message }: { readonly message: string }) =>
  Effect.andThen(
    Console.error(message),
    Effect.sync(() => {
      process.exitCode = 1;
    }),
  );

const inEnvironment =
  <A, E extends { readonly message: string }>(
    work: (
      environment: Environment,
    ) => Effect.Effect<A, E, Layer.Success<ReturnType<typeof servicesOf>>>,
  ) =>
  ({ env: name }: { readonly env: string }) => {
    const environment = environmentNamed(name);
    return environment === null
      ? told({ message: `There is no environment named ${name}` })
      : work(environment).pipe(
          Effect.provide(servicesOf(environment)),
          Effect.catch(told),
          Effect.provideService(References.MinimumLogLevel, 'Warn'),
        );
  };

const inThisWindow = inEnvironment((environment) =>
  Effect.andThen(signedIn, background(environment)),
);

const inTheBackground = inEnvironment((environment) =>
  connect({
    file: fileURLToPath(import.meta.url),
    args: [
      'background',
      ...Object.entries(environment).flatMap(([name, value]) => [
        `--${name}`,
        value,
      ]),
    ],
  }),
);

const command = Command.make(
  'connect',
  {
    env,
    foreground: Flag.Boolean('foreground').pipe(
      Flag.withDefault(false),
      Flag.withDescription('Keep it in this window, and stop it with Ctrl+C'),
    ),
  },
  ({ foreground, ...given }) =>
    (foreground ? inThisWindow : inTheBackground)(given),
).pipe(
  Command.withDescription('Runs Connect on this computer, in the background'),
  Command.withSubcommands([
    Command.make(
      'status',
      { env },
      inEnvironment(() => status),
    ).pipe(
      Command.withDescription('Says how Connect is doing on this computer'),
    ),
    Command.make(
      'stop',
      { env },
      inEnvironment(() => stop),
    ).pipe(Command.withDescription('Stops Connect on this computer')),
    Command.make(
      'background',
      {
        name: Flag.String('name'),
        cloud: Flag.String('cloud'),
        auth: Flag.String('auth'),
      },
      (environment) =>
        background(environment).pipe(Effect.provide(servicesOf(environment))),
    ).pipe(Command.unlisted),
  ]),
);

NodeRuntime.runMain(
  Command.run(command, { version: manifest.version }).pipe(
    Effect.provide(NodeServices.layer),
  ),
);
