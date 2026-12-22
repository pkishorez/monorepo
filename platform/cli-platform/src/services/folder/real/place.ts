import { isAbsolute, join } from 'node:path';

const NAME = /^[a-z0-9][a-z0-9-]*$/;

const nameOf = (kind: string, name: string) => {
  if (NAME.test(name)) return name;
  throw new Error(
    `[@kestack/cli-platform] The ${kind} "${name}" may hold only small letters, digits and hyphens`,
  );
};

const wholePath = (path: string | undefined) =>
  path !== undefined && isAbsolute(path) ? path : undefined;

export const folderPathOf = (of: {
  readonly app: string;
  readonly environment: string;
  readonly kestackHome: string | undefined;
  readonly dataHome: string | undefined;
  readonly home: string;
}) =>
  join(
    wholePath(of.kestackHome) ??
      join(
        wholePath(of.dataHome) ?? join(of.home, '.local', 'share'),
        'kestack',
      ),
    nameOf('app', of.app),
    nameOf('environment', of.environment),
  );
