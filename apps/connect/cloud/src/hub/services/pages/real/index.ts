import { Effect, Layer, Option, Schema, Stream } from 'effect';
import {
  Bundle,
  BUNDLE_PATH,
  pageOrigin,
  placeOfConnect,
} from '@kestack/connect-protocol/forward';
import { HostRefused, HUB_PAGE } from '@kestack/connect-protocol/frame';
import type { Local, LocalPagesError } from '@kestack/plugin-local-pages';
import { Place } from '../../place/contract/index.ts';
import { SignIns } from '../../sign-ins/contract/index.ts';
import {
  type Kept,
  type PageAt,
  PageRefused,
  Pages,
} from '../contract/index.ts';
import { relayOver } from './relay.ts';

const BACK = 'back';

const VERSION_PARAM = 'connect-version';

const decodeBundle = Schema.decodeUnknownOption(Bundle);

const notHere = (why: string) => Effect.fail(new PageRefused({ why }));

const shared = (connect: string) => ({
  url: (plugin: string) =>
    Effect.sync(() => {
      const found = pageOrigin(connect, plugin);
      return found === null ? null : `${found}/`;
    }),
  back: Effect.sync(() => {
    const to = new URL(location.href).searchParams.get(BACK);
    return to === null ? null : { to, hub: location.origin };
  }),
  open: (url: string) => Effect.sync(() => location.replace(url)),
});

const inBrowser = (connect: string) =>
  Pages.of({
    ...shared(connect),
    local: Effect.succeed(false),
    page: () => null,
    kept: () => Effect.succeed(null),
    install: () => notHere('Pages open from their door in a browser.'),
    served: () => notHere('Pages open from their door in a browser.'),
    relay: () =>
      Stream.fail(new HostRefused({ why: 'This Hub does not relay calls.' })),
  });

const whyOf = (plugin: string, error: LocalPagesError) => {
  switch (error.reason) {
    case 'Corrupt':
      return `${plugin} changed while it downloaded. Try again.`;
    case 'NotFound':
      return `${plugin} has no page to download yet.`;
    default:
      return `Couldn’t download ${plugin}: ${error.message}`;
  }
};

const withVersion = (url: string, version: string) => {
  const at = new URL(url);
  at.searchParams.set(VERSION_PARAM, version);
  return at.href;
};

const onPhone = (connect: string, local: Local) =>
  Effect.gen(function* () {
    const signIns = yield* SignIns;
    const relay = relayOver((input, init) => fetch(input, init));
    const place = placeOfConnect(new URL(connect).hostname);

    const doorOf = (plugin: string) => {
      const door = pageOrigin(connect, plugin);
      return door === null || plugin === HUB_PAGE
        ? notHere(`${plugin} can’t open on this phone.`)
        : Effect.succeed(door);
    };

    const tokenOf = (account: string) =>
      Effect.flatMap(signIns.bearer(account), (token) =>
        token === null
          ? notHere('Sign in again to open this app.')
          : Effect.succeed(token),
      );

    const kept = (plugin: string) =>
      local.list.pipe(
        Effect.orElseSucceed(() => []),
        Effect.map((listed) => {
          const found = listed.find(({ name }) => name === plugin);
          return found === undefined
            ? null
            : {
                url: withVersion(found.url, found.version),
                version: found.version,
                installedAt: found.installedAt,
              };
        }),
      );

    const install = ({ plugin, account }: PageAt) =>
      Effect.gen(function* () {
        const door = yield* doorOf(plugin);
        const token = yield* tokenOf(account);
        const installed = yield* local
          .install({
            name: plugin,
            manifestUrl: `${door}${BUNDLE_PATH}`,
            headers: { authorization: `Bearer ${token}` },
          })
          .pipe(
            Effect.mapError(
              (error) => new PageRefused({ why: whyOf(plugin, error) }),
            ),
          );
        const url = yield* local
          .urlFor(plugin)
          .pipe(
            Effect.mapError(
              (error) => new PageRefused({ why: whyOf(plugin, error) }),
            ),
          );
        return {
          url: withVersion(url, installed.version),
          version: installed.version,
          installedAt: installed.installedAt,
        } satisfies Kept;
      });

    const served = ({ plugin, account }: PageAt) =>
      Effect.gen(function* () {
        const door = yield* doorOf(plugin);
        const token = yield* tokenOf(account);
        const answer = yield* Effect.tryPromise({
          try: (signal) =>
            fetch(`${door}${BUNDLE_PATH}`, {
              headers: { authorization: `Bearer ${token}` },
              cache: 'no-store',
              signal,
            }).then((response) => (response.ok ? response.json() : null)),
          catch: () =>
            new PageRefused({ why: `Couldn’t reach ${plugin}’s door.` }),
        });
        const bundle = decodeBundle(answer);
        if (Option.isNone(bundle))
          return yield* notHere(`${plugin} has no page to download now.`);
        return bundle.value.version;
      });

    return Pages.of({
      ...shared(connect),
      local: Effect.succeed(true),
      page: (plugin) => (place === null ? null : { ...place, plugin }),
      kept,
      install,
      served,
      relay: ({ plugin, account }, asked) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const door = pageOrigin(connect, plugin);
            const token = yield* signIns.bearer(account);
            if (door === null || token === null)
              return Stream.fail(
                new HostRefused({ why: 'This Hub can’t reach the door.' }),
              );
            return relay(door, token, asked);
          }),
        ),
    });
  });

export const pagesLayer = Layer.effect(
  Pages,
  Effect.gen(function* () {
    const { phone, connect } = yield* Place;
    return phone === null ? inBrowser(connect) : yield* onPhone(connect, phone);
  }),
);
