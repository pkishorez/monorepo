import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Phone, Plugin, Transport } from '@kestack/connect-plugin/ui';
import { LINK_MAX, watch } from '../../../../actions.ts';
import { BookmarksPlugin } from '../../../../plugin.ts';

export const BookmarksReplica = Plugin.replica(BookmarksPlugin, {
  bookmarks: { from: watch },
});

export const BookmarksOn = Replica.read('BookmarksOn', {
  uses: [BookmarksReplica],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ bookmark: BookmarksReplica.at(computer).bookmarks })
        .orderBy(({ bookmark }) => bookmark.savedAt, 'desc'),
});

export const Filter = Schema.Literals(['all', 'unread', 'videos']);
export type Filter = typeof Filter.Type;

export const Change = Schema.TaggedUnion({
  Save: { url: Schema.String, link: Schema.NullOr(Schema.String) },
  Read: { id: Schema.String, read: Schema.Boolean },
  Tag: { id: Schema.String, tags: Schema.Array(Schema.String) },
  Remove: { id: Schema.String },
});
export type Change = typeof Change.Type;

export const Asked = Schema.Struct({
  computer: Schema.String,
  change: Change,
});
export type Asked = typeof Asked.Type;

export const Unsaved = Schema.Struct({
  computer: Schema.String,
  change: Change,
  refused: Schema.Boolean,
});
export type Unsaved = typeof Unsaved.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const BookmarksShape = Actor.define('Bookmarks', {
  description:
    'The links saved on one Computer, newest first, kept on this device: writable while it is online, each change shown at once, and the last this device saw, read-only, while it is away.',
  requires: [BookmarksReplica, Transport, Phone],
  props: Plugin.One,
  model: {
    draft: Schema.String,
    latest: Schema.Array(Asked),
    unsaved: Schema.Array(Unsaved),
    query: Schema.String,
    filter: Filter,
    tag: Schema.NullOr(Schema.String),
    tagging: Schema.NullOr(Schema.String),
    tagsDraft: Schema.String,
    noVideo: Schema.NullOr(Schema.String),
    shared: Schema.Array(
      Schema.Struct({ id: Schema.String, url: Schema.String }),
    ),
  },
  data: {
    bookmarks: BookmarksOn.result,
  },
  message: {
    Drafted: asked(
      { url: Schema.String.check(Schema.isMaxLength(LINK_MAX)) },
      'Type or paste the link to save next',
    ),
    SaveAsked: asked(
      {},
      'Save the typed link to the Computer shown, at once; a link already saved there is not saved twice; refused while it is away',
    ),
    Searched: asked(
      { text: Schema.String },
      'Show only the links whose title, description, address or tags hold every typed word; empty shows them all',
    ),
    Filtered: asked(
      { filter: Filter },
      'Show all links, only the unread ones, or only the videos',
    ),
    TagPicked: asked(
      { tag: Schema.NullOr(Schema.String) },
      'Show only the links with this tag, or every tag again with null',
    ),
    ReadSet: asked(
      { id: Schema.String, read: Schema.Boolean },
      'Mark one link of the Computer shown, by its id, read or unread; refused while that Computer is away',
    ),
    Opened: asked(
      { id: Schema.String },
      'The link was opened in a new tab, so mark it read; nothing happens while its Computer is away',
    ),
    TagsOpened: asked(
      { id: Schema.String },
      'Start editing the tags of one link of the Computer shown, by its id',
    ),
    TagsDrafted: asked(
      { text: Schema.String },
      'Type the tags of the link being edited, separated by commas',
    ),
    TagsSaved: asked({}, 'Save the typed tags on the link being edited'),
    TagsClosed: asked({}, 'Stop editing tags without saving them'),
    Removed: asked(
      { id: Schema.String },
      'Remove one link of the Computer shown, by its id, for good; refused while that Computer is away',
    ),
    SentToVideo: asked(
      { id: Schema.String },
      'Leave for the Video app with this video link, to save it there',
    ),
    RetryAsked: asked(
      { change: Change },
      'Try a change again that its Computer did not save',
    ),
    Dropped: asked(
      { change: Change },
      'Give up on a change that its Computer did not save',
    ),
    LinkShared: { id: Schema.String, url: Schema.String },
    SharedPicked: { id: Schema.String },
    Failed: Unsaved.fields,
    VideoMissed: { id: Schema.String },
  },
});
