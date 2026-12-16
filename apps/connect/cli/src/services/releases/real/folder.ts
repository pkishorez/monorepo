import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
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

const namesOf = (folder: string): ReadonlyArray<string> => {
  const manifest = join(folder, 'package.json');
  if (!existsSync(manifest)) return [];
  const read = JSON.parse(readFileSync(manifest, 'utf8')) as Record<
    string,
    unknown
  >;
  return ['dependencies', 'devDependencies', 'peerDependencies'].flatMap(
    (field) => {
      const deps = read[field];
      return typeof deps === 'object' && deps !== null ? Object.keys(deps) : [];
    },
  );
};

const linkedOf = (folder: string, name: string): string | null => {
  const at = join(folder, 'node_modules', name);
  if (!existsSync(at) || !lstatSync(at).isSymbolicLink()) return null;
  const real = realpathSync(at);
  return real.split(sep).includes('node_modules') ? null : real;
};

const builtFrom = (folder: string): ReadonlyArray<string> => {
  const seen = new Set<string>([resolve(folder)]);
  const next = [resolve(folder)];
  while (next.length > 0) {
    const at = next.pop()!;
    for (const name of namesOf(at)) {
      const linked = linkedOf(at, name);
      if (linked === null || seen.has(linked)) continue;
      seen.add(linked);
      next.push(linked);
    }
  }
  return [...seen].sort();
};

export const hashOf = (folder: string) => {
  const hash = createHash('sha256');
  for (const root of builtFrom(folder)) {
    hash.update(root === resolve(folder) ? '.' : root).update('\0');
    for (const path of [...filesOf(root)].sort())
      hash
        .update(path.split(sep).join('/'))
        .update('\0')
        .update(readFileSync(join(root, path)))
        .update('\0');
  }
  return hash.digest('hex');
};

const BINS = [join('bin', 'ke-connect.mjs'), join('dist', 'ke-connect.js')];

const binFrom = (from: string): string => {
  const at = BINS.map((bin) => join(from, bin)).find((bin) => existsSync(bin));
  if (at !== undefined) return at;
  const up = dirname(from);
  if (up === from) throw new Error('ke-connect has no bin/ke-connect.mjs');
  return binFrom(up);
};

const CLI = binFrom(dirname(fileURLToPath(import.meta.url)));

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
