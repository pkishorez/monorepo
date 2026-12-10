import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { Files, type FilesAt } from '@kestack/connect-plugin/ui';
import {
  type At,
  type Copy,
  Offline,
  OfflineFailed,
} from '../contract/index.ts';
import { canWrite, dropped, listed, videoOf, writing } from './shelf.ts';

const LEGACY_DATABASE = 'video-offline';

const LEGACY_FOLDER = 'videos';

const whyOf = (cause: unknown) =>
  new OfflineFailed({
    why: cause instanceof Error ? cause.message : String(cause),
  });

const forgetLegacy = Effect.promise(async () => {
  if (typeof indexedDB !== 'undefined')
    await new Promise<void>((done) => {
      const deleting = indexedDB.deleteDatabase(LEGACY_DATABASE);
      deleting.onsuccess = () => done();
      deleting.onerror = () => done();
      deleting.onblocked = () => done();
    });
  await globalThis.navigator?.storage
    ?.getDirectory?.()
    .then((root) => root.removeEntry(LEGACY_FOLDER, { recursive: true }))
    .catch(() => undefined);
});

const folderOf = (at: FilesAt) =>
  canWrite() ? at.directory : Effect.succeed(null);

export const layer = Layer.effect(
  Offline,
  Effect.gen(function* () {
    const files = yield* Files;
    yield* Effect.forkScoped(forgetLegacy);
    const loaded = new Map<
      string,
      Effect.Effect<SubscriptionRef.SubscriptionRef<ReadonlyArray<Copy>>>
    >();
    const load = (computer: string) =>
      Effect.gen(function* () {
        const folder = yield* folderOf(files.at(computer));
        const found = yield* Effect.promise(() =>
          folder === null
            ? Promise.resolve([] as Array<Copy>)
            : listed(folder).catch(() => [] as Array<Copy>),
        );
        return yield* SubscriptionRef.make<ReadonlyArray<Copy>>(found);
      });
    const listOf = (computer: string) => {
      let found = loaded.get(computer);
      if (found === undefined) {
        found = Effect.runSync(Effect.cached(load(computer)));
        loaded.set(computer, found);
      }
      return found;
    };
    const shownIn =
      (list: SubscriptionRef.SubscriptionRef<ReadonlyArray<Copy>>) =>
      (copy: Copy | null, key: string) =>
        Effect.runSync(
          SubscriptionRef.update(list, (now) => [
            ...now.filter((each) => each.key !== key),
            ...(copy === null ? [] : [copy]),
          ]),
        );
    return {
      copies: (computer) =>
        computer === ''
          ? Stream.make([])
          : Stream.unwrap(
              Effect.map(listOf(computer), SubscriptionRef.changes),
            ),
      keep: ({ computer, key, title, url }) =>
        Effect.gen(function* () {
          const folder = yield* folderOf(files.at(computer));
          if (folder === null)
            return yield* new OfflineFailed({
              why: 'This browser can’t keep videos',
            });
          const shown = shownIn(yield* listOf(computer));
          yield* Effect.tryPromise({
            try: async (signal) => {
              void navigator.storage?.persist?.().catch(() => false);
              const keeping: Copy = {
                key,
                title,
                state: 'keeping',
                progress: 0,
                size: null,
              };
              shown(keeping, key);
              try {
                const file = await writing(folder, key);
                try {
                  const response = await fetch(url, {
                    credentials: 'include',
                    signal,
                  });
                  if (!response.ok || response.body === null)
                    throw new Error(
                      `The Computer answered ${response.status}, so nothing was kept`,
                    );
                  const total = Number(response.headers.get('content-length'));
                  const reader = response.body.getReader();
                  let size = 0;
                  let percent = 0;
                  while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    await file.write(value);
                    size += value.byteLength;
                    const now =
                      total > 0 ? Math.floor((size / total) * 100) : 0;
                    if (now !== percent) {
                      percent = now;
                      shown({ ...keeping, progress: now / 100 }, key);
                    }
                  }
                  await file.kept({ key, title, size });
                  shown({ key, title, state: 'kept', progress: 1, size }, key);
                } catch (cause) {
                  await file.abort();
                  throw cause;
                }
              } catch (cause) {
                shown(null, key);
                throw cause;
              }
            },
            catch: whyOf,
          });
        }),
      remove: ({ computer, key }: At) =>
        Effect.gen(function* () {
          const shown = shownIn(yield* listOf(computer));
          const folder = yield* folderOf(files.at(computer));
          if (folder !== null)
            yield* Effect.promise(() => dropped(folder, key));
          shown(null, key);
        }),
      open: ({ computer, key }: At) =>
        Effect.gen(function* () {
          const folder = yield* folderOf(files.at(computer));
          if (folder === null)
            return yield* new OfflineFailed({
              why: 'This video is not kept here',
            });
          return yield* Effect.tryPromise({
            try: async () => URL.createObjectURL(await videoOf(folder, key)),
            catch: whyOf,
          });
        }),
      close: (src) => Effect.sync(() => URL.revokeObjectURL(src)),
    };
  }),
);
