import { isAbsolute, join } from 'node:path';

const NAME = /^[a-z0-9][a-z0-9-]*$/;

const nameOf = (kind: string, name: string) => {
  if (NAME.test(name)) return name;
  throw new Error(
    `[@kestack/cli-platform] The ${kind} "${name}" may hold only small letters, digits and hyphens`,
  );
};

export const folderPathOf = (of: {
  readonly app: string;
  readonly environment: string;
  readonly dataHome: string | undefined;
  readonly home: string;
}) =>
  join(
    of.dataHome !== undefined && isAbsolute(of.dataHome)
      ? of.dataHome
      : join(of.home, '.local', 'share'),
    'kestack',
    nameOf('app', of.app),
    nameOf('environment', of.environment),
  );
