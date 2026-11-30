import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Duration, Effect } from 'effect';
import type {
  CacheError,
  DownloadFailed,
  Downloads,
  HashMismatch,
} from '../../downloads/contract/index.js';
import type { Locks } from '../../locks/contract/index.js';
import { type ReleaseAsked, ReleaseUnavailable } from '../contract/index.js';

export const SOURCES_ENV = 'KE_PLUGIN_SOURCES';

const BUILD = Duration.minutes(3);

const KIT = new URL(
  `../../../plugin/node${import.meta.url.endsWith('.ts') ? '.ts' : '.js'}`,
  import.meta.url,
);

const whyNotDownloaded = (
  { plugin, release }: ReleaseAsked,
  error: DownloadFailed | HashMismatch | CacheError,
) => {
  switch (error._tag) {
    case 'HashMismatch':
      return `${release.url} is not the Release asked for: its sha256 is ${error.actual}`;
    case 'DownloadFailed':
      return error.missing
        ? `${plugin} ${release.hash} has no file; run the build`
        : `Could not download ${release.url}: ${error.message}`;
    case 'CacheError':
      return `Could not keep ${release.url} in ${error.path}: ${error.message}`;
  }
};

const unavailable = (why: string) => (cause: unknown) =>
  new ReleaseUnavailable({
    why: `${why}: ${cause instanceof Error ? cause.message : String(cause)}`,
  });

export const wrapperOf = (server: string) =>
  [
    `import server from ${JSON.stringify(pathToFileURL(server).href)};`,
    `import { serve } from ${JSON.stringify(KIT.href)};`,
    'serve(server);',
    '',
  ].join('\n');

const sourceWrapper = (cache: string, plugin: string, server: string) =>
  Effect.try({
    try: () => {
      const folder = join(cache, 'sources');
      mkdirSync(folder, { recursive: true });
      const file = join(folder, `${plugin}.mjs`);
      writeFileSync(file, wrapperOf(server));
      return file;
    },
    catch: unavailable(`Could not write the wrapper for ${server}`),
  });

const pnpmBuild = (folder: string) =>
  Effect.callback<void, ReleaseUnavailable>((resume) => {
    execFile(
      'pnpm',
      ['run', 'build'],
      { cwd: folder, timeout: Duration.toMillis(BUILD) },
      (error, stdout, stderr) =>
        resume(
          error === null
            ? Effect.void
            : Effect.fail(
                new ReleaseUnavailable({
                  why: `pnpm run build in ${folder} failed: ${`${stdout}${stderr}`.trim().split('\n').slice(-3).join(' ')}`,
                }),
              ),
        ),
    );
  });

const sourceBundle = (
  cache: string,
  locks: Locks['Service'],
  plugin: string,
  folder: string,
) =>
  Effect.gen(function* () {
    yield* locks
      .hold(folder, BUILD)
      .pipe(Effect.mapError(unavailable(`Could not build ${plugin}`)));
    yield* Effect.log(`Building ${plugin} from source for Docker`);
    yield* pnpmBuild(folder);
    return yield* Effect.try({
      try: () => {
        const built = join(folder, 'dist', `${plugin}.mjs`);
        const hash = createHash('sha256')
          .update(readFileSync(built))
          .digest('hex');
        const kept = join(cache, 'sources', `${hash}.mjs`);
        mkdirSync(join(cache, 'sources'), { recursive: true });
        if (!existsSync(kept)) copyFileSync(built, kept);
        return kept;
      },
      catch: unavailable(`Could not keep the build of ${plugin}`),
    });
  }).pipe(Effect.scoped);

export const release = (options: {
  readonly cache: string;
  readonly sources: string;
  readonly downloads: Downloads['Service'];
  readonly locks: Locks['Service'];
}) => {
  const { cache, sources, downloads, locks } = options;
  return (asked: ReleaseAsked) => {
    const folder = join(sources, asked.plugin);
    const server = join(folder, 'src', 'server.ts');
    if (sources !== '' && existsSync(server))
      return Effect.log(`${asked.plugin} runs from source: ${server}`).pipe(
        Effect.andThen(
          asked.runner === 'docker'
            ? sourceBundle(cache, locks, asked.plugin, folder)
            : sourceWrapper(cache, asked.plugin, server),
        ),
      );
    return downloads
      .fetch({
        url: asked.release.url,
        sha256: asked.release.hash,
        file: `releases/${asked.release.hash}.mjs`,
      })
      .pipe(
        Effect.mapError(
          (error) =>
            new ReleaseUnavailable({ why: whyNotDownloaded(asked, error) }),
        ),
      );
  };
};
