import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Host, Plugin, Transport } from '@kestack/connect-plugin/ui';
import {
  FOLDER_MAX,
  Item,
  LINK_MAX,
  TrimChoice,
  Version,
  WantChoice,
  watch,
} from '../../../../actions.ts';
import { LibraryPlugin } from '../../../../plugin.ts';
import { Kind } from '../../../../tables.ts';
import { Address } from '../../../services/address/contract/index.ts';
import { Offline } from '../../../services/offline/contract/index.ts';

export const LibraryReplica = Plugin.replica(LibraryPlugin, {
  items: { from: watch },
});

export const UNSORTED = ':unsorted';

export const Copy = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  state: Schema.Literals(['keeping', 'kept']),
  progress: Schema.Finite,
  size: Schema.NullOr(Schema.Finite),
});

export const Where = Schema.Struct({
  computer: Schema.String,
  id: Schema.String,
});
export type Where = typeof Where.Type;

export const Row = Schema.Struct({ ...Item.fields, pending: Schema.Boolean });

export const Seen = Schema.Struct({
  computer: Schema.String,
  heard: Schema.Boolean,
  items: Schema.Array(Row),
  copies: Schema.Array(Copy),
});
export type Seen = typeof Seen.Type;

const FolderName = Schema.String.check(Schema.isMaxLength(FOLDER_MAX));

const LinkText = Schema.String.check(Schema.isMaxLength(LINK_MAX));

const Folder = Schema.NullOr(FolderName);

export const Change = Schema.TaggedUnion({
  Save: {
    url: Schema.String,
    kind: Schema.NullOr(Kind),
    want: WantChoice,
    next: Schema.Boolean,
    folder: Folder,
    link: Schema.NullOr(Schema.String),
  },
  Move: { id: Schema.String, next: Schema.Boolean, folder: Folder },
  Rename: { from: Schema.String, to: Schema.String },
  Again: { id: Schema.String },
  Remove: { id: Schema.String },
  Want: { id: Schema.String, want: WantChoice },
  Trim: { id: Schema.String, choice: TrimChoice },
  Untrim: { id: Schema.String },
  Keep: { id: Schema.String, version: Schema.NullOr(Version) },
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
  why: Schema.NullOr(Schema.String),
});
export type Unsaved = typeof Unsaved.Type;

export const Shown = Schema.Struct({
  ...Row.fields,
  computer: Schema.String,
  computerName: Schema.String,
  online: Schema.Boolean,
  copy: Schema.NullOr(Copy),
  trimmedCopy: Schema.NullOr(Copy),
  notesCopy: Schema.NullOr(Copy),
  unsaved: Schema.NullOr(Unsaved),
});
export type Shown = typeof Shown.Type;

export const Draft = Schema.Struct({
  url: LinkText,
  kind: Schema.NullOr(Kind),
  want: WantChoice,
  next: Schema.Boolean,
  folder: Folder,
  computer: Schema.NullOr(Schema.String),
});
export type Draft = typeof Draft.Type;

export const Link = Schema.Struct({
  computer: Schema.String,
  url: Schema.String,
});
export type Link = typeof Link.Type;

export const Notice = Schema.Struct({
  at: Schema.Finite,
  text: Schema.String,
  about: Schema.String,
  undo: Schema.NullOr(
    Schema.Struct({
      ...Where.fields,
      next: Schema.Boolean,
      folder: Folder,
    }),
  ),
  move: Schema.NullOr(Where),
  change: Schema.NullOr(Link),
});
export type Notice = typeof Notice.Type;

export const Ask = Schema.TaggedUnion({
  Finished: {},
  NextPicked: {},
  MoveOpened: {},
  ChoosingOpened: {},
  RetryAsked: {},
  RemoveAsked: {},
  CopiesRemoved: {},
  KeepAsked: { version: Schema.NullOr(Version) },
  ChangeRetried: {},
});
export type Ask = typeof Ask.Type;

export const View = Schema.Literals(['next', 'vault']);
export type View = typeof View.Type;

export const Show = Schema.Literals(['all', ...Kind.literals]);
export type Show = typeof Show.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const one = (description: string) => asked(Where.fields, description);

export const LibraryShape = Actor.define('Library', {
  description:
    'The videos and bookmarks of every Computer in one place. Up next holds what to watch or read now; the Vault holds the rest, in folders that are one across Computers by their name. A video plays at the top of the screen with its summary, transcript and cuts under it, and shrinks into a mini player that plays on while the library is browsed; a bookmark opens as its page, with its summary. Done with, an item goes to the Vault, where it can be moved to a folder. A video’s file plays from its Computer, or from this device once kept here.',
  requires: [LibraryReplica, Transport, Offline, Address, Host],
  props: Plugin.All,
  model: {
    view: View,
    place: Schema.NullOr(Schema.String),
    show: Show,
    computer: Schema.NullOr(Schema.String),
    query: Schema.NullOr(Schema.String),
    opened: Schema.NullOr(Where),
    noted: Schema.Boolean,
    playing: Schema.NullOr(Where),
    minimized: Schema.Boolean,
    draft: Schema.NullOr(Draft),
    filing: Schema.NullOr(Where),
    naming: Schema.Boolean,
    choosing: Schema.NullOr(Link),
    renaming: Schema.NullOr(Schema.String),
    seen: Schema.Array(Seen),
    latest: Schema.Array(Asked),
    unsaved: Schema.Array(Unsaved),
    removing: Schema.NullOr(Where),
    notice: Schema.NullOr(Notice),
    shared: Schema.Array(
      Schema.Struct({ id: Schema.String, url: Schema.String }),
    ),
  },
  message: {
    ViewPicked: asked({ view: View }, 'Show Up next or the Vault'),
    PlacePicked: asked(
      { place: Schema.NullOr(Schema.String) },
      'Open one folder of the Vault by its name, or :unsorted for what has none; null goes back to the Vault',
    ),
    ShowPicked: asked(
      { show: Show },
      'In a folder, show everything, or only its videos or its bookmarks',
    ),
    ComputerPicked: asked(
      { computer: Schema.NullOr(Schema.String) },
      'Show only what one Computer keeps, by its id; null shows every Computer',
    ),
    Searched: asked(
      { query: Schema.NullOr(Schema.String) },
      'Search titles, sites and folders, in Up next and the Vault alike; null closes the search',
    ),
    ItemOpened: one(
      'Open one item, by its Computer and id: a video plays at the top of the screen, with its summary, transcript and cuts under it, in place of any video playing before; a bookmark opens as its page, to read with its summary',
    ),
    ItemClosed: asked({}, 'Close the open bookmark'),
    ItemAsked: asked(
      { ...Where.fields, ask: Ask },
      'Do one thing to one item, as from its menu: be done with it, put it in Up next, choose its folder, change what is kept of it, read it again, delete it, keep it on this device or remove it from here, or try again a change that was not saved',
    ),
    NotesOpened: asked({}, 'Show the summary of the open bookmark'),
    NotesClosed: asked({}, 'Close the summary of the open bookmark'),
    AddOpened: asked({}, 'Open the form that adds a link'),
    Drafted: asked(
      {
        url: Schema.optionalKey(LinkText),
        kind: Schema.optionalKey(Kind),
        want: Schema.optionalKey(WantChoice),
        next: Schema.optionalKey(Schema.Boolean),
        folder: Schema.optionalKey(Folder),
        computer: Schema.optionalKey(Schema.String),
      },
      'Fill in the form that adds a link: the link, whether it is a video or a bookmark when its link does not tell, what to keep of it, Up next or the Vault and its folder there, and the Computer to keep it',
    ),
    AddClosed: asked({}, 'Close the form that adds a link, saving nothing'),
    SaveAsked: asked(
      {},
      'Save the link in the form; one that is saved already, on any Computer, is not saved twice',
    ),
    Finished: one(
      'Done with one item of Up next: it goes to the Vault, back to its folder or to Unsorted',
    ),
    NextPicked: one('Put one item of the Vault in Up next again'),
    MoveOpened: one('Choose a folder for one item of the Vault'),
    NamingOpened: asked({}, 'Name a new folder for the item to move'),
    MoveClosed: asked({}, 'Leave the item in the folder it is in'),
    Moved: asked(
      { ...Where.fields, folder: Folder },
      'Move one item of the Vault to a folder by its name, new or not, or to Unsorted with null',
    ),
    ChoosingOpened: asked(
      Link.fields,
      'Ask what to keep of one item, by its Computer and link: it ready to watch or read, just its summary, or just its video',
    ),
    ChoosingClosed: asked({}, 'Leave what is kept of it as it is'),
    WantPicked: asked(
      { ...Where.fields, want: WantChoice },
      'Change what is kept of one item on its Computer: it ready to watch or read, just its summary, or just its video',
    ),
    RenameOpened: asked(
      { folder: Schema.String },
      'Open the form that renames a folder, by its name',
    ),
    RenameClosed: asked({}, 'Close the form that renames a folder'),
    FolderRenamed: asked(
      { from: FolderName, to: FolderName },
      'Rename a folder on every Computer that can be reached; renamed to one that is there already, the two become one',
    ),
    RemoveAsked: one('Ask whether to delete one item for good'),
    RemoveClosed: asked({}, 'Keep the item it asks about'),
    Removed: one('Delete one item for good, with its files, without asking'),
    Undone: asked({}, 'Undo the last move'),
    KeepAsked: asked(
      { ...Where.fields, version: Schema.NullOr(Version) },
      'Keep one item on this device, for while its Computer is away: the short version or the full video, with its summary and transcript; null for what has no video, its text and summary',
    ),
    CopiesRemoved: one(
      'Remove one item from this device; it stays on its Computer',
    ),
    TrimAsked: asked(
      { ...Where.fields, choice: TrimChoice },
      'Make the short version of one video on its Computer, with its summary and transcript, keeping the original; another choice replaces the one before',
    ),
    TrimCancelled: one(
      'Stop making the short version of one video; one made before stays',
    ),
    RetryAsked: one(
      'Try one item again: download a video that failed, or read and sum up a bookmark’s page again',
    ),
    ChangeRetried: asked(
      { computer: Schema.String, change: Change },
      'Try a change again that its Computer, or this device, did not save',
    ),
    Dropped: asked(
      { computer: Schema.String, change: Change },
      'Give up on a change that its Computer, or this device, did not save',
    ),
    Ended: Where.fields,
    WatchMinimized: {},
    WatchExpanded: {},
    WatchClosed: Where.fields,
    Watched: { ...Where.fields, watched: Schema.Finite },
    Seen: Seen.fields,
    LinkAsked: { url: Schema.String },
    LinkShared: { id: Schema.String, url: Schema.String },
    SharedPicked: { id: Schema.String },
    NotesMissed: Where.fields,
    CopyOutdated: { computer: Schema.String, key: Schema.String },
    Failed: Unsaved.fields,
  },
});
