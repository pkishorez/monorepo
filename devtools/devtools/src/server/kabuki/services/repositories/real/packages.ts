import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';

import type { Package } from '../../../../rpc/contract/index.js';
import { text } from './git.js';

const parsed = (read: string | null) => {
  if (read === null) return null;
  try {
    return JSON.parse(read) as {
      readonly name?: unknown;
      readonly scripts?: Readonly<Record<string, unknown>>;
      readonly workspaces?: unknown;
    };
  } catch {
    return null;
  }
};

const unquoted = (item: string) => item.trim().replace(/^(['"])(.*)\1$/, '$2');

export const pnpmGlobs = (yaml: string): ReadonlyArray<string> => {
  const lines = yaml.split('\n');
  const start = lines.findIndex((line) => /^packages\s*:/.test(line));
  if (start === -1) return [];
  const after = lines.slice(start + 1);
  const end = after.findIndex((line) => /^\S/.test(line));
  return (end === -1 ? after : after.slice(0, end)).flatMap((line) => {
    const item = /^\s*-\s*(.+?)\s*(#.*)?$/.exec(line);
    return item === null ? [] : [unquoted(item[1]!)];
  });
};

const workspacesOf = (workspaces: unknown): ReadonlyArray<string> | null => {
  const list = Array.isArray(workspaces)
    ? workspaces
    : typeof workspaces === 'object' && workspaces !== null
      ? (workspaces as { readonly packages?: unknown }).packages
      : null;
  return Array.isArray(list)
    ? list.filter((one): one is string => typeof one === 'string')
    : null;
};

const segmentSource = (segment: string) =>
  segment
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');

const segmentPattern = (segment: string) =>
  new RegExp(`^${segmentSource(segment)}$`);

const globPattern = (glob: string) =>
  new RegExp(
    `^${glob
      .replace(/\/+$/, '')
      .split('/')
      .map((segment) =>
        segment === '**' ? '(?:[^/]+/)*' : `${segmentSource(segment)}/`,
      )
      .join('')}$`,
  );

const folders = async (at: string) =>
  (await readdir(at, { withFileTypes: true }).catch(() => []))
    .filter(
      (entry) =>
        entry.isDirectory() &&
        entry.name !== 'node_modules' &&
        !entry.name.startsWith('.'),
    )
    .map(({ name }) => name);

const expand = async (
  root: string,
  segments: ReadonlyArray<string>,
  at: string,
): Promise<ReadonlyArray<string>> => {
  const [first, ...rest] = segments;
  if (first === undefined) return [at];
  if (first === '**') {
    const below = await Promise.all(
      (await folders(join(root, at))).map((name) =>
        expand(root, segments, join(at, name)),
      ),
    );
    return [...(await expand(root, rest, at)), ...below.flat()];
  }
  if (!first.includes('*')) return expand(root, rest, join(at, first));
  const pattern = segmentPattern(first);
  const matched = (await folders(join(root, at))).filter((name) =>
    pattern.test(name),
  );
  return (
    await Promise.all(matched.map((name) => expand(root, rest, join(at, name))))
  ).flat();
};

const packageAt = async (
  root: string,
  path: string,
): Promise<ReadonlyArray<Package>> => {
  const folder = join(root, path);
  const read = parsed(await text(join(folder, 'package.json')));
  if (read === null) return [];
  return [
    {
      name: typeof read.name === 'string' ? read.name : basename(folder),
      path: path === '' ? '.' : path,
      folder,
      fakeApp: typeof read.scripts?.['build:fake'] === 'string',
    },
  ];
};

const globsOf = async (root: string) => {
  const yaml = await text(join(root, 'pnpm-workspace.yaml'));
  if (yaml !== null) return pnpmGlobs(yaml);
  return workspacesOf(
    parsed(await text(join(root, 'package.json')))?.workspaces,
  );
};

export const packagesOf = async (
  root: string,
): Promise<ReadonlyArray<Package>> => {
  const globs = await globsOf(root);
  if (globs === null) return packageAt(root, '');
  const left = globs
    .filter((glob) => glob.startsWith('!'))
    .map((glob) => globPattern(glob.slice(1)));
  const found = await Promise.all(
    globs
      .filter((glob) => !glob.startsWith('!'))
      .map((glob) =>
        expand(root, glob.replace(/^\.\//, '').split('/').filter(Boolean), ''),
      ),
  );
  const paths = [...new Set(found.flat())].filter(
    (path) => !left.some((pattern) => pattern.test(`${path}/`)),
  );
  return (await Promise.all(paths.map((path) => packageAt(root, path))))
    .flat()
    .sort((one, other) => one.path.localeCompare(other.path));
};
