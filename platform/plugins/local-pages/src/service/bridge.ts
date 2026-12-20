import {
  platform as here,
  unavailable,
  type Platform,
} from '@kestack/web-platform/plugins';
import { Effect } from 'effect';
import type { LocalPagesPlugin, Support } from '../contract/index.ts';
import { LocalPagesError, reasonOf } from './error.ts';
import type { Local, LocalPagesSupport } from './support.ts';

const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : typeof error === 'string'
      ? error
      : 'LocalPages failed.';

const call = <A>(
  method: string,
  run: () => Promise<A>,
): Effect.Effect<A, LocalPagesError> =>
  Effect.tryPromise({ try: run, catch: (error) => error }).pipe(
    Effect.catch((error) => {
      const reason = reasonOf(error);
      return reason === 'Unsupported'
        ? Effect.die(
            new Error(
              `LocalPages said it could serve pages, then refused ${method}: ${messageOf(error)}`,
            ),
          )
        : Effect.fail(
            new LocalPagesError({ reason, message: messageOf(error) }),
          );
    }),
  );

const local = (plugin: LocalPagesPlugin, on: Platform): Local => ({
  _tag: 'Local',
  via: on.shell === 'ios' ? 'WKURLSchemeHandler' : 'WebViewClient',
  install: (request) => call('install', () => plugin.install(request)),
  list: Effect.map(
    call('list', () => plugin.list()),
    ({ pages }) => pages,
  ),
  remove: (name) => call('remove', () => plugin.remove({ name })),
  urlFor: (name) =>
    Effect.map(
      call('urlFor', () => plugin.urlFor({ name })),
      ({ url }) => url,
    ),
  useHub: (name) => call('useHub', () => plugin.useHub({ name })),
  resetHub: call('resetHub', () => plugin.resetHub()),
  shown: Effect.ignore(Effect.tryPromise(() => plugin.shown())),
});

const NOT_HERE: Support = { available: false };

export const bridge = (plugin: LocalPagesPlugin, on: Platform = here()) => ({
  support: Effect.tryPromise(() => plugin.support()).pipe(
    Effect.orElseSucceed(() => NOT_HERE),
    Effect.map(({ available, missing }): LocalPagesSupport => {
      if (on.shell === 'web') return unavailable('Browser', on);
      if (on.shell === 'desktop') return unavailable('DesktopApp', on);
      if (available) return local(plugin, on);
      return unavailable(missing ?? 'AppLacksPlugin', on);
    }),
  ),
});
