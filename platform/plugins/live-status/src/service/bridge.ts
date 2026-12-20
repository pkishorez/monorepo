import { platform as here, type Platform } from '@kestack/web-platform/plugins';
import { Effect, Queue, Stream } from 'effect';
import type {
  LiveStatusEndOptions,
  LiveStatusEntry,
  LiveStatusInput,
  LiveStatusPlugin,
  LiveStatusTheme,
  LiveStatusThemeName,
  RawSupport,
} from '../contract/index.ts';
import { themeByName } from '../shared/index.ts';
import { type LiveStatusError, toLiveStatusError } from './error.ts';
import { type LiveStatusSupport, supportOf } from './support.ts';

const attempt = <A>(
  call: () => Promise<A>,
): Effect.Effect<A, LiveStatusError> =>
  Effect.tryPromise({ try: call, catch: toLiveStatusError });

const DEFAULT_SUPPORT: RawSupport = {
  surface: 'in-app',
  permission: 'granted',
};

export const bridge = (plugin: LiveStatusPlugin, on: Platform = here()) => {
  const resolveSupport = (
    call: () => Promise<RawSupport>,
  ): Effect.Effect<LiveStatusSupport> =>
    attempt(call).pipe(
      Effect.orElseSucceed(() => DEFAULT_SUPPORT),
      Effect.map((raw) =>
        supportOf(
          raw,
          on,
          Effect.suspend(() =>
            resolveSupport(() => plugin.requestPermission()),
          ),
        ),
      ),
    );

  return {
    support: Effect.suspend(() => resolveSupport(() => plugin.support())),

    setTheme: (
      theme: LiveStatusThemeName | LiveStatusTheme,
    ): Effect.Effect<void> =>
      attempt(() =>
        plugin.setTheme(typeof theme === 'string' ? themeByName(theme) : theme),
      ).pipe(Effect.ignore),

    upsert: (
      input: LiveStatusInput,
    ): Effect.Effect<LiveStatusEntry, LiveStatusError> =>
      attempt(() => plugin.upsert(input)),

    end: (
      options: LiveStatusEndOptions,
    ): Effect.Effect<void, LiveStatusError> =>
      attempt(() => plugin.end(options)),

    list: attempt(() => plugin.list()).pipe(
      Effect.map(({ entries }): ReadonlyArray<LiveStatusEntry> => entries),
      Effect.orElseSucceed((): ReadonlyArray<LiveStatusEntry> => []),
    ),

    changes: Stream.callback<ReadonlyArray<LiveStatusEntry>>((queue) =>
      Effect.acquireRelease(
        Effect.promise(() =>
          plugin.addListener('change', ({ entries }) => {
            Queue.offerUnsafe(queue, entries);
          }),
        ),
        (handle) => Effect.promise(() => handle.remove()),
      ),
    ),

    opened: Stream.callback<string>((queue) =>
      Effect.acquireRelease(
        Effect.promise(() =>
          plugin.addListener('open', ({ deepLink }) => {
            if (deepLink !== '') Queue.offerUnsafe(queue, deepLink);
          }),
        ),
        (handle) => Effect.promise(() => handle.remove()),
      ),
    ),
  };
};
