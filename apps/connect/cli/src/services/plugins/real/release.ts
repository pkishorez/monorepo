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
import { Duration, Effect, Schema } from 'effect';
import {
  PACKAGE_FILE,
  PluginPackageJson,
  type PluginUses,
  SERVER_FILE,
} from '@kestack/connect-plugin';
import type { Locks } from '../../locks/contract/index.js';
import type { Registry } from '../../registry/contract/index.js';
import {
  type Fetched,
  type ReleaseAsked,
  ReleaseUnavailable,
} from '../contract/index.js';

export const SOURCES_ENV = 'KE_PLUGIN_SOURCES';

const BUILD = Duration.minutes(3);

const KIT = new URL(import.meta.resolve('@kestack/connect-plugin/node'));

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
        const built = join(folder, 'dist', 'package', SERVER_FILE);
        const hash = createHash('sha256')
          .update(readFileSync(built))
          .digest('hex');
        const kept = join(cache, 'sources', hash);
        mkdirSync(kept, { recursive: true });
        const file = join(kept, SERVER_FILE);
        if (!existsSync(file)) copyFileSync(built, file);
        return file;
      },
      catch: unavailable(`Could not keep the build of ${plugin}`),
    });
  }).pipe(Effect.scoped);

const NO_USES: PluginUses = [];

const usesIn = (kept: string) =>
  Effect.try(
    () =>
      Schema.decodeUnknownSync(PluginPackageJson)(
        readFileSync(join(kept, PACKAGE_FILE), 'utf8'),
      ).uses ?? NO_USES,
  ).pipe(Effect.orElseSucceed(() => NO_USES));

const fromSource = (file: string): Fetched => ({ file, uses: NO_USES });

export const release = (options: {
  readonly cache: string;
  readonly sources: string;
  readonly registry: Registry['Service'];
  readonly locks: Locks['Service'];
}) => {
  const { cache, sources, registry, locks } = options;
  return (asked: ReleaseAsked): Effect.Effect<Fetched, ReleaseUnavailable> => {
    const folder = join(sources, asked.plugin);
    const server = join(folder, 'src', 'server.ts');
    const local = asked.release.url.startsWith('file:');
    if (sources !== '' && !local && existsSync(server))
      return Effect.log(`${asked.plugin} runs from source: ${server}`).pipe(
        Effect.andThen(
          asked.runner === 'docker'
            ? sourceBundle(cache, locks, asked.plugin, folder)
            : sourceWrapper(cache, asked.plugin, server),
        ),
        Effect.map(fromSource),
      );
    return registry.package(asked.plugin, asked.release).pipe(
      Effect.flatMap((kept) =>
        Effect.map(usesIn(kept), (uses) => ({
          file: join(kept, SERVER_FILE),
          uses,
        })),
      ),
      Effect.mapError(({ why }) => new ReleaseUnavailable({ why })),
    );
  };
};
