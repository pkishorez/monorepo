import {
  cpSync,
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import {
  MoveFailed,
  type MovedDefaults,
  type TakeAsked,
} from '../contract/index.js';

const DEFAULT = 'default';

export const PACKAGE = 'package';

const MARK = 'version';

const MANIFEST = 'plugin.json';

const KEPT = new Set([
  'data',
  'plugin.log',
  'tables',
  DEFAULT,
  PACKAGE,
  'agent',
  'source',
]);

const isKept = (entry: string) =>
  KEPT.has(entry) || entry.startsWith('tables.');

const isFolder = (path: string) => statSync(path).isDirectory();

const isTemporary = (entry: string) => entry.startsWith('.package-');

const copyInto = (from: string, folder: string) => {
  const temp = join(folder, `.package-${process.pid}-${Date.now()}`);
  try {
    cpSync(from, temp, { recursive: true, errorOnExist: true });
    renameSync(temp, join(folder, PACKAGE));
  } finally {
    if (existsSync(temp)) rmSync(temp, { recursive: true, force: true });
  }
};

export const movePackages = (
  home: string,
  packages: string,
): ReadonlyArray<string> => {
  const plugins = join(home, 'plugins');
  const moved: Array<string> = [];
  if (!existsSync(plugins)) return moved;
  for (const plugin of readdirSync(plugins).sort()) {
    const folder = join(plugins, plugin);
    if (!isFolder(folder) || existsSync(join(folder, PACKAGE))) continue;
    const mark = join(folder, MARK);
    if (!existsSync(mark)) continue;
    const version = readFileSync(mark, 'utf8').trim();
    if (version === '' || /[/\\]|^\.\.?$/.test(version)) continue;
    const from = join(packages, plugin, version);
    if (!existsSync(join(from, MANIFEST))) continue;
    copyInto(from, folder);
    moved.push(`${plugin}/${PACKAGE}`);
  }
  return moved;
};

const sameRelease = (a: string, b: string) => {
  const one = join(a, MANIFEST);
  const two = join(b, MANIFEST);
  return (
    existsSync(one) &&
    existsSync(two) &&
    readFileSync(one).equals(readFileSync(two))
  );
};

export const take = (asked: TakeAsked): Effect.Effect<string, MoveFailed> =>
  Effect.try({
    try: () => {
      const { folder } = asked.home;
      const target = join(folder, PACKAGE);
      if (existsSync(folder))
        for (const entry of readdirSync(folder))
          if (isTemporary(entry))
            rmSync(join(folder, entry), { recursive: true, force: true });
      if (sameRelease(asked.from, target)) return target;
      const fresh = join(folder, `.package-${process.pid}-${Date.now()}`);
      const old = `${fresh}-old`;
      try {
        cpSync(asked.from, fresh, { recursive: true, errorOnExist: true });
        if (existsSync(target)) renameSync(target, old);
        renameSync(fresh, target);
      } finally {
        if (existsSync(fresh)) rmSync(fresh, { recursive: true, force: true });
        if (existsSync(old)) rmSync(old, { recursive: true, force: true });
      }
      return target;
    },
    catch: (cause) =>
      new MoveFailed({
        message: `Could not put the Release in its package folder: ${cause instanceof Error ? cause.message : String(cause)}`,
      }),
  });

const settle = (home: string, packages: string): MovedDefaults => {
  const plugins = join(home, 'plugins');
  const moved: Array<string> = [];
  const left: Array<string> = [];
  if (!existsSync(plugins)) return { moved, left, packages: [] };
  for (const plugin of readdirSync(plugins).sort()) {
    const folder = join(plugins, plugin);
    if (!isFolder(folder)) continue;
    const old = join(folder, DEFAULT);
    if (existsSync(old) && isFolder(old)) {
      for (const entry of readdirSync(old).sort()) {
        const target = join(folder, entry);
        if (existsSync(target)) continue;
        renameSync(join(old, entry), target);
        moved.push(`${plugin}/${DEFAULT}/${entry}`);
      }
      if (readdirSync(old).length === 0) rmdirSync(old);
    }
    for (const entry of readdirSync(folder).sort())
      if (
        !isKept(entry) &&
        !isTemporary(entry) &&
        isFolder(join(folder, entry))
      )
        left.push(`${plugin}/${entry}`);
  }
  return { moved, left, packages: movePackages(home, packages) };
};

export const moveDefaults =
  (packages: string) =>
  (home: string): Effect.Effect<MovedDefaults, MoveFailed> =>
    Effect.try({
      try: () => settle(home, packages),
      catch: (cause) =>
        new MoveFailed({
          message: `Could not move old Plugin data folders: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    });
