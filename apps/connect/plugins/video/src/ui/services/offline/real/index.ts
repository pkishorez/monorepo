import { Effect, Layer, Stream } from 'effect';
import { Files, type KeptFile } from '@kestack/connect-plugin/ui';
import {
  type At,
  type Copy,
  Offline,
  OfflineFailed,
} from '../contract/index.ts';
import { upgraded } from './legacy.ts';

const LEGACY_DATABASE = 'video-offline';

const LEGACY_FOLDER = 'videos';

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

const copyOf = (file: KeptFile): ReadonlyArray<Copy> => {
  switch (file._tag) {
    case 'Keeping':
      return [
        {
          key: file.key,
          title: file.title,
          state: 'keeping',
          progress: file.progress ?? 0,
          size: null,
        },
      ];
    case 'Kept':
      return [
        {
          key: file.key,
          title: file.title,
          state: 'kept',
          progress: 1,
          size: file.size,
        },
      ];
    case 'Failed':
      return [];
  }
};

const pathOf = (computer: string, url: string): string | null => {
  const prefix = `/c/${encodeURIComponent(computer)}/files/`;
  const at = url.indexOf(prefix);
  if (at === -1) return null;
  const rest = url.slice(at + prefix.length).split(/[?#]/)[0] ?? '';
  try {
    return rest.split('/').map(decodeURIComponent).join('/');
  } catch {
    return null;
  }
};

export const layer = Layer.effect(
  Offline,
  Effect.gen(function* () {
    const files = yield* Files;
    yield* Effect.forkScoped(forgetLegacy);
    const ready = new Map<string, Effect.Effect<void>>();
    const readyAt = (computer: string) => {
      let found = ready.get(computer);
      if (found === undefined) {
        found = Effect.runSync(
          Effect.cached(
            Effect.flatMap(files.at(computer).directory, (folder) =>
              folder === null
                ? Effect.void
                : Effect.promise(() => upgraded(folder).catch(() => 0)),
            ),
          ),
        );
        ready.set(computer, found);
      }
      return found;
    };
    const at = (computer: string) =>
      Effect.as(readyAt(computer), files.at(computer));
    const ended = (computer: string, key: string) =>
      Stream.unwrap(Effect.map(at(computer), (here) => here.kept)).pipe(
        Stream.map((now) => now.find((each) => each.key === key)),
        Stream.filter(
          (file): file is Extract<KeptFile, { _tag: 'Kept' | 'Failed' }> =>
            file !== undefined && file._tag !== 'Keeping',
        ),
        Stream.runHead,
      );
    return {
      copies: (computer) =>
        computer === ''
          ? Stream.make([])
          : Stream.unwrap(Effect.map(at(computer), (here) => here.kept)).pipe(
              Stream.map((now) => now.flatMap(copyOf)),
            ),
      keep: ({ computer, key, title, url }) =>
        Effect.gen(function* () {
          const path = pathOf(computer, url);
          if (path === null)
            return yield* new OfflineFailed({
              why: 'This video has no file on its Computer yet',
            });
          const here = yield* at(computer);
          yield* here
            .keep({ key, title, path })
            .pipe(Effect.mapError(({ why }) => new OfflineFailed({ why })));
          const end = yield* ended(computer, key);
          if (end._tag === 'Some' && end.value._tag === 'Failed') {
            yield* here.drop(key);
            return yield* new OfflineFailed({ why: end.value.why });
          }
        }),
      remove: ({ computer, key }: At) =>
        Effect.flatMap(at(computer), (here) => here.drop(key)),
      open: ({ computer, key }: At) =>
        Effect.flatMap(at(computer), (here) => here.get(key)).pipe(
          Effect.map((file) => URL.createObjectURL(file)),
          Effect.mapError(({ why }) => new OfflineFailed({ why })),
        ),
      close: (src) => Effect.sync(() => URL.revokeObjectURL(src)),
    };
  }),
);
