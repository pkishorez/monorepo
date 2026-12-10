import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Plugin } from '@kestack/connect-plugin/ui';
import { bookmarks, PICKED_KEY } from './shared/index.ts';

const WHY: Readonly<Record<string, string>> = {
  NotALink: 'That isn’t a web link. Paste an address like example.com/page.',
  BookmarkNotFound: 'That link is already gone.',
};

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
      Effect.exit(bookmarks.on(place).save_bookmark({ url })),
      (exit) => ({ _tag: 'Saved' as const, failed: failedOf(exit) }),
    ),
});

export const setRead = Command.make('setRead', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    read: Schema.Boolean,
  }),
  run: ({ place, id, read }) =>
    Effect.map(Effect.exit(bookmarks.on(place).set_read({ id, read })), ended),
});

export const setTags = Command.make('setTags', {
  args: Schema.Struct({
    place: Schema.String,
    id: Schema.String,
    tags: Schema.Array(Schema.String),
  }),
  run: ({ place, id, tags }) =>
    Effect.map(Effect.exit(bookmarks.on(place).set_tags({ id, tags })), ended),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ place: Schema.String, id: Schema.String }),
  run: ({ place, id }) =>
    Effect.map(Effect.exit(bookmarks.on(place).remove_bookmark({ id })), ended),
});

export const remember = Command.make('remember', {
  args: Schema.Struct({ place: Schema.String }),
  run: ({ place }) =>
    Effect.sync(() => {
      try {
        globalThis.localStorage?.setItem(PICKED_KEY, place);
      } catch {
        return;
      }
    }),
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
