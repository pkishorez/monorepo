import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Computer, Plugin, Transport } from '@kestack/connect-plugin/ui';
import { Bookmark, LINK_MAX } from '../../../../actions.ts';
import { BookmarksPlugin } from '../../../../plugin.ts';

export const bookmarks = Plugin.client(BookmarksPlugin);

export const PICKED_KEY = 'bookmarks:picked';

export const keptPick = () => {
  try {
    return globalThis.localStorage?.getItem(PICKED_KEY) ?? null;
  } catch {
    return null;
  }
};

export const Filter = Schema.Literals(['all', 'unread', 'videos']);
export type Filter = typeof Filter.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const BookmarksShape = Actor.define('Bookmarks', {
  description:
    'Every Computer that runs Bookmarks in a sidebar, and the links saved on the one picked, newest first: writable while it is online, and the last this device saw, read-only, while it is away.',
  requires: [Transport],
  model: {
    draft: Schema.String,
    picked: Schema.NullOr(Schema.String),
    saving: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
    returned: Schema.Finite,
    query: Schema.String,
    filter: Filter,
    tag: Schema.NullOr(Schema.String),
    tagging: Schema.NullOr(Schema.String),
    tagsDraft: Schema.String,
  },
  data: {
    computers: { schema: Schema.NullOr(Schema.Array(Computer)), initial: null },
    everywhere: {
      schema: Schema.Record(Schema.String, Schema.Array(Bookmark)),
      initial: {},
    },
    remembered: { schema: Schema.NullOr(Schema.String), initial: null },
  },
  message: {
    Drafted: asked(
      { url: Schema.String.check(Schema.isMaxLength(LINK_MAX)) },
      'Type or paste the link to save next',
    ),
    Picked: asked(
      { place: Schema.String },
      'Show one Computer, by its id, and save the next link to it; this device remembers it for next time',
    ),
    SaveAsked: asked(
      {},
      'Save the typed link to the Computer shown; a link already saved there is not saved twice; refused while it is away',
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
    Saved: { failed: Schema.NullOr(Schema.String) },
    Ended: { failed: Schema.NullOr(Schema.String) },
  },
});
