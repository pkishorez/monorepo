import { Effect, Layer, Queue, Stream } from 'effect';
import {
  ABOUT_QUERY,
  UI_LOADED_ATTRIBUTE,
  UI_UPDATE_ATTRIBUTE,
  UiUpdate,
} from '@kestack/connect-protocol/forward';
import { CHAT_QUERY, readChatLink } from '@kestack/connect-protocol/agent';
import type { Usage } from '../../../shared/index.js';
import { type Device, Here, type Loaded } from '../contract/index.js';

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

const isUpdate = (value: string | null): value is UiUpdate =>
  value !== null && UiUpdate.literals.some((each) => each === value);

const readLoaded = (): Loaded => {
  const root = globalThis.document?.documentElement;
  const update = root?.getAttribute(UI_UPDATE_ATTRIBUTE) ?? null;
  return {
    version: root?.getAttribute(UI_LOADED_ATTRIBUTE) ?? null,
    update: isUpdate(update) ? update : null,
  };
};

const loaded = Stream.callback<Loaded>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      Queue.offerUnsafe(queue, readLoaded());
      const root = globalThis.document?.documentElement;
      if (root === undefined || typeof MutationObserver === 'undefined')
        return null;
      const watch = new MutationObserver(
        () => void Queue.offerUnsafe(queue, readLoaded()),
      );
      watch.observe(root, {
        attributes: true,
        attributeFilter: [UI_LOADED_ATTRIBUTE, UI_UPDATE_ATTRIBUTE],
      });
      return watch;
    }),
    (watch) => Effect.sync(() => watch?.disconnect()),
  ),
);

const takeAboutAsked = () => {
  const at = globalThis.location;
  if (at === undefined) return false;
  const url = new URL(at.href);
  if (!url.searchParams.has(ABOUT_QUERY)) return false;
  url.searchParams.delete(ABOUT_QUERY);
  globalThis.history?.replaceState(globalThis.history.state, '', url.href);
  return true;
};

const takeChatAsked = () => {
  const at = globalThis.location;
  if (at === undefined) return null;
  const url = new URL(at.href);
  const link = url.searchParams.get(CHAT_QUERY);
  if (link === null) return null;
  url.searchParams.delete(CHAT_QUERY);
  globalThis.history?.replaceState(globalThis.history.state, '', url.href);
  return readChatLink(link);
};

const PHONE = '(max-width: 640px) and (pointer: coarse)';

export const deviceWord = (): Device =>
  typeof globalThis.matchMedia === 'function' &&
  globalThis.matchMedia(PHONE).matches
    ? 'phone'
    : 'device';

export const layer = (options: {
  readonly usage: Effect.Effect<Usage>;
  readonly onClear: () => void;
}) =>
  Layer.sync(Here, () => ({
    device: deviceWord(),
    aboutAsked: Effect.sync(takeAboutAsked),
    chatAsked: Effect.sync(takeChatAsked),
    loaded,
    usage: options.usage,
    persisted: Effect.suspend(() => asked(bound('persisted'), null)),
    persist: Effect.suspend(() => asked(bound('persist'), false)),
    clear: Effect.sync(options.onClear),
  }));
