import {
  existsSync,
  readdirSync,
  renameSync,
  rmdirSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { MoveFailed, type MovedDefaults } from '../contract/index.js';

const DEFAULT = 'default';

const KEPT = new Set(['data', 'plugin.log', 'tables', DEFAULT]);

const isKept = (entry: string) =>
  KEPT.has(entry) || entry.startsWith('tables.');

const isFolder = (path: string) => statSync(path).isDirectory();

const settle = (home: string): MovedDefaults => {
  const plugins = join(home, 'plugins');
  const moved: Array<string> = [];
  const left: Array<string> = [];
  if (!existsSync(plugins)) return { moved, left };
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
      if (!isKept(entry) && isFolder(join(folder, entry)))
        left.push(`${plugin}/${entry}`);
  }
  return { moved, left };
};

export const moveDefaults = (
  home: string,
): Effect.Effect<MovedDefaults, MoveFailed> =>
  Effect.try({
    try: () => settle(home),
    catch: (cause) =>
      new MoveFailed({
        message: `Could not move old Plugin data folders: ${cause instanceof Error ? cause.message : String(cause)}`,
      }),
  });
