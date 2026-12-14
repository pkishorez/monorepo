import { Effect, Layer, Stream } from 'effect';
import { Files, type KeptFile } from '@kestack/connect-plugin/ui';
import {
  type At,
  type Copy,
  Offline,
  OfflineFailed,
} from '../contract/index.ts';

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
    const ended = (computer: string, key: string) =>
      files.at(computer).kept.pipe(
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
          : files
              .at(computer)
              .kept.pipe(Stream.map((now) => now.flatMap(copyOf))),
      keep: ({ computer, key, title, url }) =>
        Effect.gen(function* () {
          const path = pathOf(computer, url);
          if (path === null)
            return yield* new OfflineFailed({
              why: 'This video has no file on its Computer yet',
            });
          const here = files.at(computer);
          yield* here
            .keep({ key, title, path })
            .pipe(Effect.mapError(({ why }) => new OfflineFailed({ why })));
          const end = yield* ended(computer, key);
          if (end._tag === 'Some' && end.value._tag === 'Failed') {
            yield* here.drop(key);
            return yield* new OfflineFailed({ why: end.value.why });
          }
        }),
      remove: ({ computer, key }: At) => files.at(computer).drop(key),
      open: ({ computer, key }: At) =>
        files
          .at(computer)
          .get(key)
          .pipe(
            Effect.map((file) => URL.createObjectURL(file)),
            Effect.mapError(({ why }) => new OfflineFailed({ why })),
          ),
      read: ({ computer, key }: At) =>
        files
          .at(computer)
          .get(key)
          .pipe(
            Effect.flatMap((file) => Effect.promise(() => file.text())),
            Effect.mapError(({ why }) => new OfflineFailed({ why })),
          ),
      close: (src) => Effect.sync(() => URL.revokeObjectURL(src)),
      link: ({ computer, url }) => {
        const path = pathOf(computer, url);
        return path === null
          ? Effect.fail(
              new OfflineFailed({
                why: 'This video is not one of the library’s files',
              }),
            )
          : files
              .at(computer)
              .link(path)
              .pipe(Effect.mapError(({ why }) => new OfflineFailed({ why })));
      },
    };
  }),
);
