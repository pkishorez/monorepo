import { Config, Data, Effect } from 'effect';

export interface Environment {
  readonly name: string;
  readonly cloud: string;
  readonly auth: string;
}

export class NoSuchEnvironment extends Data.TaggedError('NoSuchEnvironment')<{
  readonly message: string;
}> {}

const localAddresses = Config.all({
  cloud: Config.String('CLOUD_URL'),
  auth: Config.String('AUTH_URL'),
});

export const environmentNamed = (
  name: string,
): Effect.Effect<Environment, NoSuchEnvironment | Config.ConfigError> => {
  if (name === 'production')
    return Effect.succeed({
      name,
      cloud: 'https://connect.kishore.app',
      auth: 'https://auth.kishore.app',
    });
  if (name === 'local')
    return Effect.map(localAddresses, (addresses) => ({ name, ...addresses }));
  if (name === 'staging' || /^pr\d+$/.test(name))
    return Effect.succeed({
      name,
      cloud: `https://${name === 'staging' ? '' : `${name}-`}connect.kestack.dev`,
      auth: 'https://auth.kestack.dev',
    });
  return Effect.fail(
    new NoSuchEnvironment({ message: `There is no environment named ${name}` }),
  );
};
