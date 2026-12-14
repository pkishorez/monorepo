import { Effect, Layer, type Stream } from 'effect';
import {
  CHAT_QUERY,
  readChatLink,
} from '@kestack/connect-plugin-contract/shared';
import type { Usage } from '../../../shared/index.js';
import { type Device, Here, type Loaded } from '../contract/index.js';

const ABOUT_LINK = 'about';

interface StorageManagerish {
  readonly persisted?: () => Promise<boolean>;
  readonly persist?: () => Promise<boolean>;
}

const storage = (): StorageManagerish | undefined =>
  (globalThis.navigator as { readonly storage?: StorageManagerish } | undefined)
    ?.storage;

const asked = <A, B>(
  run: (() => Promise<A>) | undefined,
  otherwise: B,
): Effect.Effect<A | B> =>
  run === undefined
    ? Effect.succeed(otherwise)
    : Effect.tryPromise(run).pipe(Effect.orElseSucceed(() => otherwise));

const bound = (name: 'persisted' | 'persist') => {
  const found = storage();
  const run = found?.[name];
  return typeof run === 'function' ? () => run.call(found) : undefined;
};

const fragmentOf = (url: URL) => new URLSearchParams(url.hash.slice(1));

const forget = (url: URL) => {
  try {
    globalThis.history?.replaceState(globalThis.history.state, '', url.href);
  } catch {
    return;
  }
};

const take = (name: string): string | null => {
  const at = globalThis.location;
  if (at === undefined) return null;
  const url = new URL(at.href);
  const fragment = fragmentOf(url);
  const inFragment = fragment.get(name);
  if (inFragment !== null) {
    fragment.delete(name);
    const rest = fragment.toString();
    url.hash = rest === '' ? '' : `#${rest}`;
    forget(url);
    return inFragment;
  }
  const inQuery = url.searchParams.get(name);
  if (inQuery === null) return null;
  url.searchParams.delete(name);
  forget(url);
  return inQuery;
};

const takeAboutAsked = () => take(ABOUT_LINK) !== null;

const takeChatAsked = () => {
  const link = take(CHAT_QUERY);
  return link === null ? null : readChatLink(link);
};

const PHONE = '(max-width: 640px) and (pointer: coarse)';

export const deviceWord = (): Device =>
  typeof globalThis.matchMedia === 'function' &&
  globalThis.matchMedia(PHONE).matches
    ? 'phone'
    : 'device';

export const layer = (options: {
  readonly usage: Effect.Effect<Usage>;
  readonly loaded: Stream.Stream<Loaded>;
  readonly onClear: () => void;
}) =>
  Layer.sync(Here, () => ({
    device: deviceWord(),
    aboutAsked: Effect.sync(takeAboutAsked),
    chatAsked: Effect.sync(takeChatAsked),
    loaded: options.loaded,
    usage: options.usage,
    persisted: Effect.suspend(() => asked(bound('persisted'), null)),
    persist: Effect.suspend(() => asked(bound('persist'), false)),
    clear: Effect.sync(options.onClear),
  }));
