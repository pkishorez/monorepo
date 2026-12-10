import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';

export const LINK_MAX = 2048;

export const TAG_MAX = 40;

export const TAGS_MAX = 20;

export const Link = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(LINK_MAX),
).annotate({
  description:
    'A web address, such as https://example.com/page. One without http:// or https:// is taken as https.',
});

export const Tag = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(TAG_MAX),
).annotate({
  description: 'One word or two that groups links, such as "recipes".',
});

const Tags = Schema.Array(Tag).check(Schema.isMaxLength(TAGS_MAX)).annotate({
  description:
    'Up to 20 tags. Each is kept in lower case, and a tag given twice is kept once.',
});

export const Bookmark = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.String,
  description: Schema.String,
  icon: Schema.NullOr(Schema.String),
  image: Schema.NullOr(Schema.String),
  site: Schema.String,
  tags: Schema.Array(Schema.String),
  read: Schema.Boolean,
  video: Schema.Boolean,
  savedAt: Schema.Finite,
  metaFetchedAt: Schema.NullOr(Schema.Finite),
});
export type Bookmark = typeof Bookmark.Type;

export class BookmarkNotFound extends Schema.TaggedError<BookmarkNotFound>()(
  'BookmarkNotFound',
  { id: Schema.String },
) {}

export class NotALink extends Schema.TaggedError<NotALink>()('NotALink', {
  url: Schema.String,
}) {}

const Id = Schema.String.annotate({
  description: 'The id of the bookmark, as list_bookmarks gives it.',
});

const Bookmarks = Schema.Struct({ bookmarks: Schema.Array(Bookmark) });

const ABOUT_ONE =
  'Each bookmark has its id, url, title, description, icon and image (urls or null), site (the host), tags, whether it is read, whether it is a video, when it was saved and when its title was fetched (ms since the epoch, or null while it is being fetched).';

export const saveBookmark = Action.make('save_bookmark', {
  about: `Saves a link on this Computer, unread, and gives it back at once. Its title, description and icon are fetched from the page a moment later. A link already saved, even written a little differently, is not saved twice: the one already saved comes back. ${ABOUT_ONE}`,
  input: { url: Link, tags: Schema.optionalKey(Tags) },
  output: Bookmark,
  error: NotALink,
  changes: true,
});

export const listBookmarks = Action.make('list_bookmarks', {
  about: `Every bookmark on this Computer, newest first. Give unread: true for the unread ones only, and a tag for the ones with that tag. ${ABOUT_ONE}`,
  input: {
    unread: Schema.optionalKey(
      Schema.Boolean.annotate({
        description: 'True for unread bookmarks only.',
      }),
    ),
    tag: Schema.optionalKey(Tag),
  },
  output: Bookmarks,
});

export const searchBookmarks = Action.make('search_bookmarks', {
  about: `Finds bookmarks on this Computer whose title, description, url or tags hold every word of the text, newest first. Case does not matter. ${ABOUT_ONE}`,
  input: {
    text: Schema.Trim.check(
      Schema.isMinLength(1),
      Schema.isMaxLength(200),
    ).annotate({ description: 'The words to look for.' }),
  },
  output: Bookmarks,
});

export const setRead = Action.make('set_read', {
  about: 'Marks a bookmark read or unread, and gives it back.',
  input: { id: Id, read: Schema.Boolean },
  output: Bookmark,
  error: BookmarkNotFound,
  changes: true,
});

export const setTags = Action.make('set_tags', {
  about:
    'Replaces the tags of a bookmark with the ones given, and gives it back. An empty list removes every tag.',
  input: { id: Id, tags: Tags },
  output: Bookmark,
  error: BookmarkNotFound,
  changes: true,
});

export const removeBookmark = Action.make('remove_bookmark', {
  about: 'Removes a bookmark for good.',
  input: { id: Id },
  output: Schema.Struct({ removed: Schema.String }),
  error: BookmarkNotFound,
  changes: true,
});

export const watch = Action.stream('watch', {
  output: Schema.Array(Bookmark),
});
