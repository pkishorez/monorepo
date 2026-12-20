import { execFile } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

import { Effect, Layer } from 'effect';

import { Git, type FileHash, type GitShape } from '../contract/index.js';
import { branches, commits } from './branches.js';
import { changes, diff, hashesBetween } from './diff.js';
import { file } from './file.js';
import { hostNameIn, originIn, remoteOf } from './parse.js';
import { run } from './run.js';
import { tally } from './status.js';

const fetchedAt = (folder: string) =>
  run(folder, ['rev-parse', '--git-path', 'FETCH_HEAD']).pipe(
    Effect.flatMap((path) =>
      Effect.promise(() =>
        stat(join(folder, path.trim())).then(
          (found) => found.mtimeMs,
          () => null,
        ),
      ),
    ),
    Effect.orElseSucceed(() => null),
  );

const sshHostName = (alias: string) =>
  new Promise<string | null>((resolve) => {
    execFile('ssh', ['-G', '--', alias], { encoding: 'utf8' }, (error, out) =>
      resolve(error === null ? hostNameIn(out) : null),
    );
  });

const pullRequest = (
  folder: string,
  { number, base, headOid }: Parameters<GitShape['pullRequest']>[1],
) =>
  run(folder, ['cat-file', '-t', headOid], { ok: [0, 1, 128] }).pipe(
    Effect.flatMap((type) =>
      type.trim() === 'commit'
        ? Effect.void
        : run(folder, [
            'fetch',
            '--quiet',
            'origin',
            `+refs/pull/${number}/head:refs/devtools/pull/${number}`,
          ]).pipe(Effect.asVoid),
    ),
    Effect.as({
      _tag: 'Between' as const,
      base: `origin/${base}`,
      head: headOid,
    }),
  );

const hashesCache = new Map<string, ReadonlyArray<FileHash>>();

const hashes: GitShape['hashes'] = (folder, wanted) =>
  Effect.gen(function* () {
    const base = (yield* run(folder, [
      'rev-parse',
      '--verify',
      `origin/${wanted.base}^{commit}`,
    ])).trim();
    const key = `${folder}\0${base}\0${wanted.headOid}`;
    const cached = hashesCache.get(key);
    if (cached !== undefined) return cached;
    yield* pullRequest(folder, wanted);
    const found = yield* hashesBetween(folder, base, wanted.headOid);
    hashesCache.set(key, found);
    return found;
  });

export const gitLayer = Layer.succeed(Git)({
  origin: (folder) =>
    Effect.promise(() =>
      readFile(join(folder, '.git', 'config'), 'utf8').then(
        async (config) => {
          const url = originIn(config);
          const remote = url === null ? null : remoteOf(url);
          if (remote === null) return null;
          if (remote.host === 'github.com') return remote.repository;
          if (!remote.ssh) return null;
          return (await sshHostName(remote.host)) === 'github.com'
            ? remote.repository
            : null;
        },
        () => null,
      ),
    ),
  fetch: (folder) =>
    Effect.gen(function* () {
      const remote = yield* run(folder, ['remote'], { ok: [0, 128] });
      if (remote.split('\n').includes('origin'))
        yield* run(folder, ['fetch', '--quiet', 'origin']);
      return { fetchedAt: yield* fetchedAt(folder) };
    }),
  pullRequest,
  hashes,
  tally,
  branches,
  commits,
  changes,
  diff,
  file,
});
