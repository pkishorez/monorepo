import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Duration, Effect } from 'effect';
import { ReleaseUnavailable } from '../contract/index.js';

const LEFT_OUT = new Set(['node_modules', 'dist', 'coverage']);

const BUILD = Duration.minutes(3);

export const BUILT = join('dist', 'package');

const isLeftOut = (part: string) => LEFT_OUT.has(part) || part.startsWith('.');

export const folderOf = (path: string) =>
  path.startsWith('~/') ? join(homedir(), path.slice(2)) : resolve(path);

const filesOf = (folder: string, under = ''): ReadonlyArray<string> =>
  readdirSync(join(folder, under), { withFileTypes: true })
    .filter((entry) => !isLeftOut(entry.name))
    .flatMap((entry) => {
      const path = under === '' ? entry.name : join(under, entry.name);
      if (entry.isDirectory()) return filesOf(folder, path);
      return entry.isFile() ? [path] : [];
    });

export const hashOf = (folder: string) => {
  const files = [...filesOf(folder)].sort();
  const hash = createHash('sha256');
  for (const path of files)
    hash
      .update(path.split(sep).join('/'))
      .update('\0')
      .update(readFileSync(join(folder, path)))
      .update('\0');
  return hash.digest('hex');
};

const CLI = fileURLToPath(
  new URL('../../../../bin/ke-connect.mjs', import.meta.url),
);

const lastLines = (text: string) => text.trim().split('\n').slice(-3).join(' ');

export const cliBuild = (folder: string) =>
  Effect.callback<string, ReleaseUnavailable>((resume) => {
    execFile(
      process.execPath,
      [CLI, 'build', folder],
      { cwd: folder, timeout: Duration.toMillis(BUILD) },
      (error, stdout, stderr) =>
        resume(
          error === null
            ? Effect.succeed(join(folder, BUILT))
            : Effect.fail(
                new ReleaseUnavailable({
                  why: `ke-connect build in ${folder} failed: ${lastLines(`${stdout}${stderr}`)}`,
                }),
              ),
        ),
    );
  });
