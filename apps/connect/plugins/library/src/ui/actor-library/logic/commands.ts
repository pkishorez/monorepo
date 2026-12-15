import { Cause, Effect, Exit, Option, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Host, Plugin } from '@kestack/connect-plugin/ui';
import { LibraryPlugin } from '../../../plugin.ts';
import { Address } from '../../services/address/contract/index.ts';
import { Offline } from '../../services/offline/contract/index.ts';
import {
  MoveItem,
  RemoveItem,
  RenameFolder,
  RetryItem,
  SaveItem,
  TrimItem,
  WantItem,
  WatchedItem,
} from '../../replica/index.ts';
import { Change, Where } from './shared/index.ts';

const library = Plugin.client(LibraryPlugin);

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
        SaveItem.effect.run({
          computer,
          url: change.url,
          next: change.next,
          want: change.want,
          ...(change.kind === null ? {} : { kind: change.kind }),
          ...(change.folder === null ? {} : { folder: change.folder }),
        }),
      );
      const ended = endedOf(computer, change, exit);
      if (change.link !== null) {
        const host = yield* Host;
        if (ended === undefined || ended.refused)
          yield* host.takeLink(change.link);
        yield* host.feel(ended === undefined ? 'success' : 'failure');
      }
      return ended;
    }),
});

export const decline = Command.make('decline', {
  args: Schema.Struct({ link: Schema.String }),
  run: ({ link }) => Effect.flatMap(Host, (host) => host.takeLink(link)),
});

export const move = Command.make('move', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Move }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const { id, next, folder } = change;
      const exit = yield* Effect.exit(
        MoveItem.effect.run({ computer, id, next, folder }),
      );
      yield* Effect.flatMap(Host, (host) =>
        host.feel(Exit.isSuccess(exit) ? 'tap' : 'failure'),
      );
      return endedOf(computer, change, exit);
    }),
});

export const rename = Command.make('rename', {
  args: Schema.Struct({
    computer: Schema.String,
    change: Change.cases.Rename,
    ids: Schema.Array(Schema.String),
  }),
  run: ({ computer, change, ids }) =>
    Effect.map(
      Effect.exit(
        RenameFolder.effect.run({
          computer,
          from: change.from,
          to: change.to,
          ids,
        }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const retry = Command.make('retry', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Again }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(RetryItem.effect.run({ computer, id: change.id })),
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
        RemoveItem.effect.run({ computer, id: change.id }),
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
        WantItem.effect.run({ computer, id: change.id, want: change.want }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const trim = Command.make('trim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Trim }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(
        TrimItem.effect.run({ computer, id: change.id, choice: change.choice }),
      ),
      (exit) => endedOf(computer, change, exit),
    ),
});

export const untrim = Command.make('untrim', {
  args: Schema.Struct({ computer: Schema.String, change: Change.cases.Untrim }),
  run: ({ computer, change }) =>
    Effect.map(
      Effect.exit(library.on(computer).cancel_trim({ id: change.id })),
      (exit) => endedOf(computer, change, exit),
    ),
});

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
  run: (watched) => Effect.ignore(WatchedItem.effect.run(watched)),
});
