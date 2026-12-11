import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { parse } from 'yaml';

export const workspaceOf = (root: string): ((pkg: string) => boolean) => {
  const globs = pnpmGlobs(root) ?? npmGlobs(root);
  if (globs === undefined) return () => true;
  const exclude = globs.filter((glob) => glob.startsWith('!'));
  const include = globs.filter((glob) => !glob.startsWith('!'));
  const clean = (glob: string) =>
    glob
      .replace(/^!/, '')
      .replace(/^(\.\/)+/, '')
      .replace(/\/+$/, '');
  return (pkg) =>
    include.some((glob) => posix.matchesGlob(pkg, clean(glob))) &&
    !exclude.some((glob) => posix.matchesGlob(pkg, clean(glob)));
};

export const workspaceFile = 'monoverse.workspace.json';

export const readSettings = (text: string | undefined): Settings => {
  if (text === undefined) return { notCleaned: [], ignore: [], problems: [] };
  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (cause) {
    return broken(`is not JSON: ${(cause as Error).message}`);
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json))
    return broken('must be an object.');
  const given = json as Readonly<Record<string, unknown>>;
  const unknownKey = Object.keys(given).find(
    (key) => !['$schema', notCleanedKey, 'ignore'].includes(key),
  );
  if (unknownKey !== undefined)
    return broken(`has "${unknownKey}", which is not one of its keys.`);
  for (const key of [notCleanedKey, 'ignore'])
    if (given[key] !== undefined && !isStrings(given[key]))
      return broken(`"${key}" must be a list of strings.`);
  return {
    notCleaned: (given[notCleanedKey] ?? []) as readonly string[],
    ignore: (given.ignore ?? []) as readonly string[],
    problems: [],
  };
};

export const notCleanedKey = 'commentsNotCleanedYet';

export interface Settings {
  readonly notCleaned: readonly string[];
  readonly ignore: readonly string[];
  readonly problems: readonly string[];
}

const broken = (problem: string): Settings => ({
  notCleaned: [],
  ignore: [],
  problems: [`${workspaceFile} ${problem}`],
});

const isStrings = (value: unknown): boolean =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const read = (path: string): string | undefined => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
};

const pnpmGlobs = (root: string): readonly string[] | undefined => {
  const text = read(join(root, 'pnpm-workspace.yaml'));
  if (text === undefined) return undefined;
  let document: unknown;
  try {
    document = parse(text);
  } catch {
    return undefined;
  }
  return globsIn((document as { packages?: unknown } | null)?.packages);
};

const npmGlobs = (root: string): readonly string[] | undefined => {
  const text = read(join(root, 'package.json'));
  if (text === undefined) return undefined;
  let workspaces: unknown;
  try {
    workspaces = (JSON.parse(text) as { workspaces?: unknown }).workspaces;
  } catch {
    return undefined;
  }
  return globsIn(
    Array.isArray(workspaces)
      ? workspaces
      : (workspaces as { packages?: unknown } | null | undefined)?.packages,
  );
};

const globsIn = (list: unknown): readonly string[] | undefined => {
  const globs = Array.isArray(list)
    ? list.filter((glob): glob is string => typeof glob === 'string')
    : [];
  return globs.length > 0 ? globs : undefined;
};
