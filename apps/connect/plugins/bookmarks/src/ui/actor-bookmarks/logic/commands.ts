import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Phone, Plugin } from '@kestack/connect-plugin/ui';
import {
  removeBookmark,
  saveBookmark,
  setRead as setReadAction,
  setTags as setTagsAction,
} from '../../../actions.ts';
import { BookmarksReplica } from './shared/index.ts';

const siteOf = (url: string) => {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).host;
  } catch {
    return '';
  }
};

const SaveBookmark = Plugin.mutation(BookmarksReplica, saveBookmark, {
  into: 'bookmarks',
  optimistic: ({ computer, input, pending }) =>
    BookmarksReplica.at(computer).bookmarks.insert({
      id: pending,
      url: input.url,
      title: input.url,
      description: '',
      icon: null,
      image: null,
      site: siteOf(input.url),
      tags: input.tags ?? [],
      read: false,
      video: false,
      savedAt: Date.now(),
      metaFetchedAt: null,
    }),
});

const changed =
  (edit: (bookmark: { read: boolean; tags: ReadonlyArray<string> }) => void) =>
  (computer: string, id: string) => {
    const rows = BookmarksReplica.at(computer).bookmarks;
    if (rows.has(id)) rows.update(id, edit);
  };

const SetRead = Plugin.mutation(BookmarksReplica, setReadAction, {
  into: 'bookmarks',
  optimistic: ({ computer, input }) =>
    changed((bookmark) => {
      bookmark.read = input.read;
    })(computer, input.id),
});

const SetTags = Plugin.mutation(BookmarksReplica, setTagsAction, {
  into: 'bookmarks',
  optimistic: ({ computer, input }) =>
    changed((bookmark) => {
      bookmark.tags = input.tags;
    })(computer, input.id),
});

const RemoveBookmark = Plugin.mutation(BookmarksReplica, removeBookmark, {
  into: 'bookmarks',
  optimistic: ({ computer, input }) => {
    const rows = BookmarksReplica.at(computer).bookmarks;
    if (rows.has(input.id)) rows.delete(input.id);
  },
  answer: ({ input }) => ({ removed: [input.id] }),
});

const WHY: Readonly<Record<string, string>> = {
  NotALink: 'That isn’t a web link. Paste an address like example.com/page.',
  BookmarkNotFound: 'That link is already gone.',
};

const LATER =
  'Couldn’t save the link you shared. Connect keeps it and asks again next time it opens.';

const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  const tag =
    typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    typeof error._tag === 'string'
      ? error._tag
      : '';
  return (
    WHY[tag] ?? 'Couldn’t reach that Computer, so nothing changed. Try again.'
  );
};

const ended = (exit: Exit.Exit<unknown, unknown>) => ({
  _tag: 'Ended' as const,
  failed: failedOf(exit),
});

export const save = Command.make('save', {
  args: Schema.Struct({ place: Schema.String, url: Schema.String }),
  run: ({ place, url }) =>
    Effect.map(
      Effect.exit(SaveBookmark({ computer: place, input: { url } })),
      ended,
    ),
});

export const saveShared = Command.make('saveShared', {
  args: Schema.Struct({
    place: Schema.String,
    url: Schema.String,
    link: Schema.String,
  }),
  run: ({ place, url, link }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      const exit = yield* Effect.exit(
        SaveBookmark({ computer: place, input: { url } }),
      );
      const failed = failedOf(exit);
      if (failed === null || failed === WHY['NotALink'])
        yield* phone.took(link);
      yield* phone.feel(failed === null ? 'success' : 'failure');
      return {
        _tag: 'Ended' as const,
        failed: failed === null || failed === WHY['NotALink'] ? failed : LATER,
      };
    }),
});

export const setRead = Command.make('setRead', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    read: Schema.Boolean,
  }),
  run: ({ place, id, read }) =>
    Effect.map(
      Effect.exit(SetRead({ computer: place, input: { id, read } })),
      ended,
    ),
});

export const setTags = Command.make('setTags', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    tags: Schema.Array(Schema.String),
  }),
  run: ({ place, id, tags }) =>
    Effect.map(
      Effect.exit(SetTags({ computer: place, input: { id, tags } })),
      ended,
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(
      Effect.exit(RemoveBookmark({ computer: place, input: { id } })),
      ended,
    ),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) => Effect.ignore(Plugin.pick(place)),
});

export const toVideo = Command.make('toVideo', {
  args: Schema.Struct({ url: Schema.String }),
  run: ({ url }) =>
    Effect.sync(() => {
      const video = Plugin.appUrl('video', { add: url });
      if (video === null)
        return {
          _tag: 'Ended' as const,
          failed: 'The Video app can’t be reached from here.',
        };
      (globalThis.top ?? globalThis).location.assign(video);
      return { _tag: 'Ended' as const, failed: null };
    }),
});
