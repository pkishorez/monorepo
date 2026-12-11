import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Phone, Plugin } from '@kestack/connect-plugin/ui';
import {
  removeBookmark,
  saveBookmark,
  setRead as setReadAction,
  setTags as setTagsAction,
} from '../../../actions.ts';
import { BookmarksReplica, Change } from './shared/index.ts';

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

const tagOf = (exit: Exit.Failure<unknown, unknown>) => {
  const error = Cause.squash(exit.cause);
  return typeof error === 'object' && error !== null && '_tag' in error
    ? error._tag
    : null;
};

const run = (computer: string, change: Change) => {
  switch (change._tag) {
    case 'Save':
      return Effect.exit(
        SaveBookmark({ computer, input: { url: change.url } }),
      );
    case 'Read':
      return Effect.exit(
        SetRead({ computer, input: { id: change.id, read: change.read } }),
      );
    case 'Tag':
      return Effect.exit(
        SetTags({ computer, input: { id: change.id, tags: change.tags } }),
      );
    case 'Remove':
      return Effect.exit(
        RemoveBookmark({ computer, input: { id: change.id } }),
      );
  }
};

type Outcome = 'saved' | 'refused' | 'missed';

const outcomeOf = (exit: Exit.Exit<unknown, unknown>): Outcome => {
  if (Exit.isSuccess(exit)) return 'saved';
  const tag = tagOf(exit);
  return tag === 'BookmarkNotFound'
    ? 'saved'
    : tag === 'NotALink'
      ? 'refused'
      : 'missed';
};

const answerTheShare = (link: string, outcome: Outcome) =>
  Effect.gen(function* () {
    const phone = yield* Phone;
    if (outcome !== 'missed') yield* phone.took(link);
    yield* phone.feel(outcome === 'saved' ? 'success' : 'failure');
  });

export const save = Command.make('save', {
  args: Schema.Struct({ computer: Schema.String, change: Change }),
  run: ({ computer, change }) =>
    Effect.gen(function* () {
      const outcome = outcomeOf(yield* run(computer, change));
      if (change._tag === 'Save' && change.link !== null)
        yield* answerTheShare(change.link, outcome);
      return outcome === 'saved'
        ? undefined
        : {
            _tag: 'Failed' as const,
            computer,
            change,
            refused: outcome === 'refused',
          };
    }),
});

export const decline = Command.make('decline', {
  args: Schema.Struct({ link: Schema.String }),
  run: ({ link }) => Effect.flatMap(Phone, (phone) => phone.took(link)),
});

export const toVideo = Command.make('toVideo', {
  args: Schema.Struct({ id: Schema.String, url: Schema.String }),
  run: ({ id, url }) =>
    Effect.sync(() => {
      const video = Plugin.appUrl('video', { add: url });
      if (video === null) return { _tag: 'VideoMissed' as const, id };
      (globalThis.top ?? globalThis).location.href = video;
      return undefined;
    }),
});
