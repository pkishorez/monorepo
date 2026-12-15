// oxlint-disable-next-line typescript/triple-slash-reference -- a package reading this source does not include virtual.d.ts, which declares the module
/// <reference path="../../../build/vite/virtual.d.ts" />
import { type Duration, Effect, Option } from 'effect';
import info from 'virtual:kabuki/pwa/client';
import {
  type ClientBuildInfo,
  type CommandBody,
  type CommandReply,
  decodePagesManifest,
  PAGES_CACHE,
  type PagesManifest,
  pagesManifestUrl,
} from '../../../build/index.ts';
import { isBrowser, sendCommand } from '../../status/index.ts';

const CACHE_TIMEOUT = '5 minutes';
const REPLY_TIMEOUT = '10 seconds';

const scope = (): string => (info as ClientBuildInfo | null)?.scope ?? '/';

const hasCaches = (): boolean => typeof caches !== 'undefined';

const decodeText = (text: string): Option.Option<PagesManifest> =>
  Option.liftThrowable(JSON.parse)(text).pipe(
    Option.flatMap(decodePagesManifest),
  );

const fromNetwork = async (url: string): Promise<PagesManifest | null> => {
  const response = await fetch(url, { cache: 'no-cache' }).catch(() => null);
  if (response === null || !response.ok) return null;
  const text = await response.text();
  const manifest = decodeText(text);
  if (Option.isNone(manifest)) return null;
  if (hasCaches()) {
    await caches
      .open(PAGES_CACHE)
      .then((cache) =>
        cache.put(
          url,
          new Response(text, {
            headers: { 'content-type': 'application/json' },
          }),
        ),
      )
      .catch(() => undefined);
  }
  return manifest.value;
};

const fromCache = async (url: string): Promise<PagesManifest | null> => {
  if (!hasCaches()) return null;
  const hit = await caches.match(url).catch(() => undefined);
  if (hit === undefined) return null;
  return Option.getOrNull(decodeText(await hit.text()));
};

const worker = async (): Promise<ServiceWorker | null> => {
  if (!isBrowser() || !('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker
    .getRegistration(scope())
    .catch(() => undefined);
  return registration?.active ?? navigator.serviceWorker.controller ?? null;
};

const ask = async (
  command: CommandBody,
  timeout: Duration.Input,
): Promise<CommandReply | null> => {
  const to = await worker();
  if (to === null) return null;
  const reply = await Effect.runPromise(sendCommand(to, command, timeout));
  return Option.getOrNull(reply);
};

const failedWith = (reply: CommandReply | null): never => {
  throw new Error(
    reply?.type === 'FAILED'
      ? `kabuki/pwa: the Service Worker failed: ${reply.message}`
      : 'kabuki/pwa: the Service Worker did not answer',
  );
};

/**
 * The pages of the build, as its Pages manifest lists them, and the ones this
 * device keeps for offline.
 *
 * Kept pages live in the cache `kabuki-pages`, which a new build checks
 * against its Pages manifest. Navigation still answers with the App Shell;
 * a kept page's Static Data is read from there when the network fails.
 */
export const Pwa = {
  /** The Pages manifest, from the network, else from the cache. */
  pages: async (): Promise<PagesManifest> => {
    const url = pagesManifestUrl(scope());
    const manifest = (await fromNetwork(url)) ?? (await fromCache(url));
    if (manifest === null) {
      throw new Error(
        `kabuki/pwa: no Pages manifest at ${url}, from the network or the cache`,
      );
    }
    return manifest;
  },

  /** Ask the Service Worker to keep these pages (their HTML and Static Data) for offline. */
  cachePages: async (
    paths: ReadonlyArray<string>,
  ): Promise<{ cached: string[]; failed: string[] }> => {
    const reply = await ask(
      { type: 'kabuki:pages:cache', paths },
      CACHE_TIMEOUT,
    );
    return reply?.type === 'kabuki:pages:cached'
      ? { cached: [...reply.cached], failed: [...reply.failed] }
      : { cached: [], failed: [...paths] };
  },

  /** Drop pages it kept; 'all' drops every one. */
  dropPages: async (paths: ReadonlyArray<string> | 'all'): Promise<void> => {
    if ((await worker()) === null) {
      if (paths === 'all' && hasCaches()) await caches.delete(PAGES_CACHE);
      return;
    }
    const reply = await ask(
      { type: 'kabuki:pages:drop', paths },
      REPLY_TIMEOUT,
    );
    if (reply?.type !== 'DONE') failedWith(reply);
  },

  /** The paths it keeps now. */
  cachedPages: async (): Promise<ReadonlyArray<string>> => {
    if ((await worker()) === null) return [];
    const reply = await ask({ type: 'kabuki:pages:list' }, REPLY_TIMEOUT);
    return reply?.type === 'kabuki:pages:kept'
      ? reply.paths
      : failedWith(reply);
  },
};
