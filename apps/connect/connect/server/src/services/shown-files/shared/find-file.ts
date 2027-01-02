import { Effect, Result, Stream } from 'effect';
import { Base64 } from 'effect/encoding';
import { AssistantData } from '../../assistant-data/contract/index.ts';
import { Disk } from '../../disk/contract/index.ts';
import { Folders } from '../../folders/contract/index.ts';
import { UploadFiles } from '../../upload-files/contract/index.ts';
import type { ShownFile } from '../contract/index.ts';
import { isShownInline, mediaTypeFor } from './media-types.ts';
import { pathsFor } from './paths-for.ts';

export type Place =
  | { readonly path: string; readonly name: string; readonly said?: string }
  | { readonly chatId: string; readonly picture: string };

export interface Found {
  readonly place: Place;
  readonly file: ShownFile;
}

const nameIn = (path: string) => path.slice(path.lastIndexOf('/') + 1);

const ENDINGS = new Map(
  Object.entries({
    'image/jpeg': 'jpg',
    'image/gif': 'gif',
    'image/webp': 'webp',
  }),
);

export const fileFinder = Effect.gen(function* () {
  const { realPath, look, read } = yield* Disk;
  const { home } = yield* Folders;
  const { inChat } = yield* UploadFiles;
  const { picture } = yield* AssistantData;

  const fileOnDisk = ({
    path,
    name,
    said,
  }: Extract<Place, { readonly path: string }>) =>
    Effect.gen(function* () {
      if ((yield* realPath(path)) !== path) return null;
      const found = yield* look(path);
      if (found === null) return null;
      const mediaType = mediaTypeFor(name, said);
      return {
        name,
        mediaType,
        isInline: isShownInline(mediaType),
        bytes: found.bytes,
        tag: `"${found.bytes.toString(36)}-${Math.round(found.changedAt * 1000).toString(36)}"`,
        read: (range) => read(path, range),
      } satisfies ShownFile;
    }).pipe(Effect.orElseSucceed(() => null));

  const pictureInChat = (chatId: string, reference: string) =>
    Effect.gen(function* () {
      const found = yield* picture(chatId, reference);
      const bytes =
        found === null ? null : Result.getOrNull(Base64.decode(found.data));
      if (found === null || bytes === null) return null;
      const { mediaType } = found;
      const data = Uint8Array.from(bytes);
      return {
        name: `picture.${ENDINGS.get(mediaType) ?? 'png'}`,
        mediaType,
        isInline: isShownInline(mediaType),
        bytes: data.length,
        tag: `"${reference.slice(reference.indexOf(':') + 1)}"`,
        read: ({ at, bytes: length }) =>
          Stream.succeed(data.subarray(at, at + length)),
      } satisfies ShownFile;
    }).pipe(Effect.orElseSucceed(() => null));

  const fileAt = (place: Place): Effect.Effect<ShownFile | null> =>
    'path' in place
      ? fileOnDisk(place)
      : pictureInChat(place.chatId, place.picture);

  const foundAt = (place: Place): Effect.Effect<Found | null> =>
    Effect.map(fileAt(place), (file) =>
      file === null ? null : { place, file },
    );

  const find = (chatId: string, of: string): Effect.Effect<Found | null> =>
    Effect.gen(function* () {
      const attached = yield* inChat(chatId, of);
      if (attached !== null) {
        const { path, name, mediaType } = attached;
        const real = yield* realPath(path);
        return real === null
          ? null
          : yield* foundAt({ path: real, name, said: mediaType });
      }
      if (of.startsWith('picture:'))
        return yield* foundAt({ chatId, picture: of });
      for (const path of pathsFor(of, home)) {
        const real = yield* realPath(path);
        const found =
          real === null
            ? null
            : yield* foundAt({ path: real, name: nameIn(path) });
        if (found !== null) return found;
      }
      return null;
    });

  return { find, fileAt };
});
