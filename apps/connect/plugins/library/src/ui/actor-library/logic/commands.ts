import { Cause, Effect, Exit, Option, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Phone, Plugin } from '@kestack/connect-plugin/ui';
import {
  cancelTrim,
  type Item,
  moveItem,
  removeItem,
  renameFolder,
  retryItem,
  saveItem,
  trimItem,
  wantItem,
  watchedItem,
} from '../../../actions.ts';
import { LibraryPlugin } from '../../../plugin.ts';
import { isVideoLink, siteOf, titleOf } from '../../../links.ts';
import { Address } from '../../services/address/contract/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import { Change, LibraryReplica, Where } from './shared/index.ts';

const itemsAt = (computer: string) => LibraryReplica.at(computer).items;

type Draft = { -readonly [K in keyof Item]: Item[K] };

const changing = (
  computer: string,
  id: string,
  change: (item: Draft) => void,
) => {
  const items = itemsAt(computer);
  if (items.has(id)) items.update(id, change);
};

const SaveItem = Plugin.mutation(LibraryReplica, saveItem, {
  into: 'items',
  optimistic: ({ computer, input, pending }) => {
    const kind = input.kind ?? (isVideoLink(input.url) ? 'video' : 'bookmark');
    itemsAt(computer).insert({
      id: pending,
      kind,
      want: input.want ?? 'ready',
      url: input.url,
      title: titleOf(input.url),
      source: siteOf(input.url),
      about: '',
      picture: null,
      framed: false,
      next: input.next ?? true,
      folder: input.folder ?? null,
      placedAt: Date.now(),
      watched: 0,
      savedAt: Date.now(),
      readyAt: null,
      state: 'queued',
      progress: 0,
      error: null,
      duration: null,
      language: null,
      file: null,
      fileUrl: null,
      size: null,
      edit: null,
      trimmedUrl: null,
    });
  },
});

const MoveItem = Plugin.mutation(LibraryReplica, moveItem, {
  into: 'items',
  optimistic: ({ computer, input }) =>
    changing(computer, input.id, (item) => {
      item.next = input.next ?? item.next;
      if (input.folder !== undefined) item.folder = input.folder;
      item.placedAt = Date.now();
    }),
});

const RenameFolder = Plugin.mutation(LibraryReplica, renameFolder, {
  into: 'items',
  optimistic: ({ computer, input }) => {
    for (const { id, folder } of itemsAt(computer).toArray)
      if (folder?.toLowerCase() === input.from.toLowerCase())
        changing(computer, id, (item) => {
          item.folder = input.to;
        });
  },
  answer: ({ output }) => ({ put: output.items }),
});

const WatchedItem = Plugin.mutation(LibraryReplica, watchedItem, {
  into: 'items',
  optimistic: ({ computer, input }) =>
    changing(computer, input.id, (item) => {
      item.watched = input.watched;
    }),
});

const RetryItem = Plugin.mutation(LibraryReplica, retryItem, {
  into: 'items',
  optimistic: ({ computer, input }) =>
    changing(computer, input.id, (item) => {
      item.state = 'queued';
      item.progress = 0;
      item.error = null;
    }),
});

const RemoveItem = Plugin.mutation(LibraryReplica, removeItem, {
  into: 'items',
  optimistic: ({ computer, input }) => {
    const items = itemsAt(computer);
    if (items.has(input.id)) items.delete(input.id);
  },
  answer: ({ input }) => ({ removed: [input.id] }),
});

const WantItem = Plugin.mutation(LibraryReplica, wantItem, {
  into: 'items',
  optimistic: ({ computer, input }) =>
    changing(computer, input.id, (item) => {
      item.want = input.want;
    }),
});

const TrimItem = Plugin.mutation(LibraryReplica, trimItem, {
  into: 'items',
  optimistic: ({ computer, input }) =>
    changing(computer, input.id, (item) => {
      item.edit = {
        choice: input.choice,
        state: 'queued',
        step: item.state === 'ready' ? 'listening' : 'waiting',
        progress: 0,
        error: null,
        missing: null,
        file: null,
        size: null,
        length: null,
        cuts: null,
        askedAt: Date.now(),
      };
      item.trimmedUrl = null;
    }),
});

const CancelTrim = Plugin.mutation(LibraryReplica, cancelTrim, {
  into: 'items',
});

const tagged = Schema.Struct({
  _tag: Schema.String,
  why: Schema.optionalKey(Schema.String),
});

const endedOf = (
  computer: string,
  change: Change,
  exit: Exit.Exit<unknown, unknown>,
) => {
  if (Exit.isSuccess(exit)) return undefined;
  const error = Option.getOrNull(
    Schema.decodeUnknownOption(tagged)(Cause.squash(exit.cause)),
  );
  if (error?._tag === 'ItemNotFound') return undefined;
  return {
    _tag: 'Failed' as const,
    computer,
    change,
    refused: error?._tag === 'NotALink',
    why: error?._tag === 'OfflineFailed' ? (error.why ?? null) : null,
  };
};

export const drop = Command.make('drop', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(Address, (address) => address.drop),
});

export const save = Command.make('save', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Save }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        SaveItem({
          computer,
          input: {
            url: change.url,
            next: change.next,
            want: change.want,
            ...(change.kind === null ? {} : { kind: change.kind }),
            ...(change.folder === null ? {} : { folder: change.folder }),
          },
        }),
      );
      const ended = endedOf(computer, change, exit);
      if (change.link !== null) {
        const phone = yield* Phone;
        if (ended === undefined || ended.refused)
          yield* phone.took(change.link);
        yield* phone.feel(ended === undefined ? 'success' : 'failure');
      }
      return ended;
    }),
});

export const decline = Command.make('decline', {
  args: Schema.Struct({ link: Schema.String }),
  run: ({ link }) => Effect.flatMap(Phone, (phone) => phone.took(link)),
});

export const move = Command.make('move', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Move }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const { id, next, folder } = change;
      const exit = yield* Effect.exit(
        MoveItem({ computer, input: { id, next, folder } }),
      );
      yield* Effect.flatMap(Phone, (phone) =>
        phone.feel(Exit.isSuccess(exit) ? 'tap' : 'failure'),
      );
      return endedOf(computer, change, exit);
    }),
});

export const rename = Command.make('rename', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Rename }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        RenameFolder({ computer, input: { from: change.from, to: change.to } }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const retry = Command.make('retry', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Again }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(RetryItem({ computer, input: { id: change.id } })),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({
    computer: Schema.String,
    change: Change.cases.Remove,
    keys: Schema.Array(Schema.String),
  }),
  run: ({ computer, change, keys }) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(
        RemoveItem({ computer, input: { id: change.id } }),
      );
      if (Exit.isSuccess(exit))
        yield* Effect.flatMap(Offline, (offline) =>
          Effect.forEach(keys, (key) => offline.remove({ computer, key })),
        );
      return endedOf(computer, change, exit);
    }),
});

export const want = Command.make('want', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Want }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        WantItem({ computer, input: { id: change.id, want: change.want } }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const trim = Command.make('trim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Trim }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        TrimItem({
          computer,
          input: { id: change.id, choice: change.choice },
        }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const untrim = Command.make('untrim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Untrim }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(CancelTrim({ computer, input: { id: change.id } })),
      (exit) => endedOf(computer, change, exit),
    ),
});

const library = Plugin.client(LibraryPlugin);

const keepNotes = ({ computer, id, key, title }: typeof Noting.Type) =>
  Effect.gen(function* () {
    const offline = yield* Offline;
    const { url } = yield* library.on(computer).item_notes({ id, file: true });
    if (url !== null) yield* offline.keep({ computer, key, title, url });
  });

const Noting = Schema.Struct({
  ...Where.fields,
  key: Schema.String,
  title: Schema.String,
});

export const note = Command.make('note', {
  args: Noting,
  run: (notes) => Effect.ignore(keepNotes(notes)),
});

export const keep = Command.make('keep', {
  args: Schema.Struct({
    computer: Schema.String,
    change: Change.cases.Keep,
    title: Schema.String,
    key: Schema.String,
    url: Schema.NullOr(Schema.String),
  }),
  run: ({ computer, change, title, key, url }) =>
    Effect.map(
      Effect.exit(
        url === null
          ? keepNotes({ computer, id: change.id, key, title })
          : Effect.flatMap(Offline, (offline) =>
              offline.keep({ computer, key, title, url }),
            ),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({
    computer: Schema.String,
    keys: Schema.Array(Schema.String),
  }),
  run: ({ computer, keys }) =>
    Effect.flatMap(Offline, (offline) =>
      Effect.forEach(keys, (key) => offline.remove({ computer, key }), {
        discard: true,
      }),
    ),
});

export const tell = Command.make('tell', {
  args: Schema.Struct({ ...Where.fields, watched: Schema.Finite }),
  run: ({ computer, ...input }) =>
    Effect.ignore(WatchedItem({ computer, input })),
});
