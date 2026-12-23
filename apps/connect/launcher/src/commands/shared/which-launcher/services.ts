import { Console, Effect, Layer, References } from 'effect';
import { CliPlatform } from '@kestack/cli-platform/node';
import manifest from '../../../../package.json' with { type: 'json' };
import { cloudLayer } from '../../../services/cloud/real/index.ts';
import { accountsLayer } from './accounts.ts';
import { environmentNamed } from './environment.ts';
import type { Environment } from './environment.ts';
import { ownFolder } from './place.ts';

export const servicesFor = (
  { name, cloud, auth }: Environment,
  folder: string | undefined,
) =>
  cloudLayer(cloud).pipe(
    Layer.provideMerge(accountsLayer({ auth, version: manifest.version })),
    Layer.provideMerge(
      CliPlatform.layer({
        app: 'connect',
        environment: name,
        folder: ownFolder(folder, name),
      }),
    ),
  );

const told = ({ message }: { readonly message: string }) =>
  Effect.andThen(
    Console.error(message),
    Effect.sync(() => {
      process.exitCode = 1;
    }),
  );

export const inEnvironment =
  <A, E extends { readonly message: string }>(
    work: (
      environment: Environment,
      folder: string | undefined,
    ) => Effect.Effect<A, E, Layer.Success<ReturnType<typeof servicesFor>>>,
  ) =>
  ({
    env,
    folder,
  }: {
    readonly env: string;
    readonly folder: string | undefined;
  }) =>
    environmentNamed(env).pipe(
      Effect.flatMap((environment) =>
        Effect.provide(
          work(environment, folder),
          servicesFor(environment, folder),
        ),
      ),
      Effect.catch(told),
      Effect.provideService(References.MinimumLogLevel, 'Warn'),
    );
