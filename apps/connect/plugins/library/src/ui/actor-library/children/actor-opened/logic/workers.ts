import { Effect, Option, Schema } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Plugin } from '@kestack/connect-plugin/ui';
import { Notes } from '../../../../../actions.ts';
import { LibraryPlugin } from '../../../../../plugin.ts';
import { Offline } from '../../../../services/offline/contract/index.ts';
import { whereOfKey } from '../../../logic/shared/index.ts';
import {
  copyKeysPlaying,
  type OpenedShape,
  type Read,
  type Streamed,
} from './shared/index.ts';

const library = Plugin.client(LibraryPlugin);

const parsed = Schema.decodeUnknownEffect(Schema.fromJsonString(Notes));

const keptNotes = Effect.fnUntraced(function* (
  computer: string,
  key: string | null,
) {
  if (key === null) return yield* Effect.fail('Nothing is kept here.');
  const offline = yield* Offline;
  return yield* parsed(yield* offline.read({ computer, key }));
});

const UNREAD: Read = { notes: null, why: 'Couldn’t reach its Computer.' };

export const readNotes = ({
  args: { computer, id, online, copy },
  set,
}: {
  readonly args: {
    readonly computer: string;
    readonly id: string;
    readonly online: boolean;
    readonly copy: string | null;
  };
  readonly set: (value: Read | null) => Effect.Effect<void>;
}) =>
  Effect.gen(function* () {
    if (id === '') return yield* set(null);
    const fresh = online
      ? yield* Effect.option(
          library.on(computer).item_notes({ id, file: false }),
        )
      : Option.none();
    const found = Option.isSome(fresh)
      ? fresh
      : yield* Effect.option(keptNotes(computer, copy));
    return yield* set(
      Option.isSome(found) ? { notes: found.value, why: null } : UNREAD,
    );
  });

export const linkStream = ({
  args: { computer, url },
  set,
}: {
  readonly args: { readonly computer: string; readonly url: string | null };
  readonly set: (value: Streamed | null) => Effect.Effect<void>;
}) =>
  url === null
    ? set(null)
    : Effect.flatMap(Offline, (offline) =>
        offline.link({ computer, url }),
      ).pipe(
        Effect.orElseSucceed((): string | null => null),
        Effect.flatMap((src) => set({ url, src })),
      );

export const workers: WorkersOf<typeof OpenedShape> = {
  opening: {
    each: copyKeysPlaying,
    run: (self, key) =>
      Effect.gen(function* () {
        const offline = yield* Offline;
        const src = yield* Effect.acquireRelease(
          offline.open({ computer: whereOfKey(key).computer, key }),
          offline.close,
        );
        yield* self.send({ _tag: 'CopyOpened', key, src });
        return yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.catchTag('OfflineFailed', () =>
          self.send({ _tag: 'CopyBroken', key }),
        ),
      ),
  },
};
