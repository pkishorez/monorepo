import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duration, Effect } from 'effect';
import { ReleaseUnavailable } from '../contract/index.js';

const LEFT_OUT = new Set(['node_modules', 'dist', 'coverage']);

const BUILD = Duration.minutes(3);

export const BUILT = join('dist', 'package');

const isLeftOut = (part: string) => LEFT_OUT.has(part) || part.startsWith('.');

export const folderOf = (path: string) =>
  path.startsWith('~/') ? join(homedir(), path.slice(2)) : resolve(path);

export const hashOf = (folder: string) => {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)))
    .filter((path) => !path.split(sep).some(isLeftOut))
    .sort();
  const hash = createHash('sha256');
  for (const path of files)
    hash
      .update(path.split(sep).join('/'))
      .update('\0')
      .update(readFileSync(join(folder, path)))
      .update('\0');
  return hash.digest('hex');
};

const KIT = fileURLToPath(
  new URL(
    '../../bin/connect-plugin.js',
    import.meta.resolve('@kestack/connect-plugin'),
  ),
);

const lastLines = (text: string) => text.trim().split('\n').slice(-3).join(' ');

export const kitBuild = (folder: string) =>
  Effect.callback<string, ReleaseUnavailable>((resume) => {
    execFile(
      process.execPath,
      [KIT, 'build', folder],
      { cwd: folder, timeout: Duration.toMillis(BUILD) },
      (error, stdout, stderr) =>
        resume(
          error === null
            ? Effect.succeed(join(folder, BUILT))
            : Effect.fail(
                new ReleaseUnavailable({
                  why: `connect-plugin build in ${folder} failed: ${lastLines(`${stdout}${stderr}`)}`,
                }),
              ),
        ),
    );
  });
