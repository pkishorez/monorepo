import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Duration, Effect, Layer, Queue, Stream } from 'effect';
import {
  type CacheError,
  type DownloadFailed,
  Downloads,
  type HashMismatch,
} from '../../downloads/contract/index.js';
import {
  type PluginEvent,
  type PluginRun,
  Plugins,
} from '../contract/index.js';
import {
  child,
  type Launch,
  LOG_LINES,
  previousGone,
  socketFree,
} from './process.js';

const READY_WITHIN = Duration.minutes(1);
const MARK_EVERY = Duration.hours(24);

export const SOURCES_ENV = 'KE_PLUGIN_SOURCES';

const tail = (log: ReadonlyArray<string>, lines: ReadonlyArray<string>) =>
  [...log, ...lines].slice(-LOG_LINES);

const whyNotDownloaded = (
  run: PluginRun,
  error: DownloadFailed | HashMismatch | CacheError,
) => {
  switch (error._tag) {
    case 'HashMismatch':
      return `${run.release.url} is not the Plugin asked for: its sha256 is ${error.actual}`;
    case 'DownloadFailed':
      return error.missing
        ? `${run.name} ${run.release.hash} has no file; run the build`
        : `Could not download ${run.release.url}: ${error.message}`;
    case 'CacheError':
      return `Could not keep ${run.release.url} in ${error.path}: ${error.message}`;
  }
};

export const sourceOf = (sources: string, name: string): Launch | null => {
  if (sources === '') return null;
  const file = join(sources, name, 'src', 'server', 'main.ts');
  return existsSync(file)
    ? {
        file,
        fromSource: {
          tsconfig: join(sources, '..', '..', '..', 'tsconfig.json'),
        },
      }
    : null;
};

const TIMED_OUT = { _tag: 'TimedOut' } as const;

const start =
  (downloads: Downloads['Service'], sources: string) => (run: PluginRun) =>
    Stream.callback<PluginEvent>((queue) => {
      const say = (event: PluginEvent) => Queue.offerUnsafe(queue, event);
      const fail = (why: string, log: ReadonlyArray<string> = []) =>
        Effect.sync(() => {
          say({ _tag: 'Failed', why, log: tail(log, [why]) });
          Queue.endUnsafe(queue);
        });
      const launchOf = Effect.gen(function* () {
        const source = sourceOf(sources, run.name);
        if (source !== null) {
          yield* Effect.log(`${run.name} runs from source: ${source.file}`);
          return source;
        }
        const file = yield* downloads.fetch({
          url: run.release.url,
          sha256: run.release.hash,
          name: 'plugin.mjs',
        });
        yield* Effect.forkScoped(
          downloads
            .use(run.release.hash)
            .pipe(
              Effect.ignore,
              Effect.andThen(Effect.sleep(MARK_EVERY)),
              Effect.forever,
            ),
        );
        return { file, fromSource: null } satisfies Launch;
      });
      const running = Effect.gen(function* () {
        const launch = yield* Effect.result(launchOf);
        if (launch._tag === 'Failure')
          return yield* fail(whyNotDownloaded(run, launch.failure));
        say({ _tag: 'Downloaded' });
        if (!(yield* previousGone(run.folders.data)))
          return yield* fail(`The ${run.name} Plugin before it did not exit`);
        if (!(yield* socketFree(run.socket)))
          return yield* fail(
            `${run.socket} is still in use by another process`,
          );
        const events = yield* child(run, launch.success);
        let log: ReadonlyArray<string> = [];
        let ready = false;
        let said: string | null = null;
        while (true) {
          const event = ready
            ? yield* Queue.take(events)
            : yield* Queue.take(events).pipe(
                Effect.timeoutOrElse({
                  duration: READY_WITHIN,
                  orElse: () => Effect.succeed(TIMED_OUT),
                }),
              );
          switch (event._tag) {
            case 'TimedOut':
              return yield* fail(
                `${run.name} did not say it was ready within ${Duration.format(READY_WITHIN)}`,
                log,
              );
            case 'Lines':
              log = tail(log, event.lines);
              break;
            case 'Step':
              say(event);
              break;
            case 'Ready':
              ready = true;
              say(event);
              break;
            case 'Failed':
              said = event.why;
              break;
            case 'Exit':
              return yield* fail(
                said ?? `${run.name} exited with ${event.code}`,
                log,
              );
          }
        }
      });
      return Effect.forkScoped(running);
    });

export const layer = Layer.effect(
  Plugins,
  Effect.gen(function* () {
    const downloads = yield* Downloads;
    const sources = yield* Effect.sync(() => process.env[SOURCES_ENV] ?? '');
    return Plugins.of({ start: start(downloads, sources) });
  }),
);
