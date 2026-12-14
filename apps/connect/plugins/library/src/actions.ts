import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';
import { Choice, Edit, ItemState, Kind, Want } from './tables.ts';

export const LINK_MAX = 2048;

export const FOLDER_MAX = 60;

export const Link = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(LINK_MAX),
).annotate({
  description:
    'The address of a web page, or of a video page or file, such as https://www.youtube.com/watch?v=…. One without https:// is taken as https.',
});

export const Folder = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(FOLDER_MAX),
).annotate({
  description:
    'A folder of the Vault, by its name. A folder is only its name, whatever its capitals, and exists while something is in it: name a new one to make it.',
});

export const Item = Schema.Struct({
  id: Schema.String,
  kind: Kind,
  want: Want,
  url: Schema.String,
  title: Schema.String,
  source: Schema.String,
  about: Schema.String,
  picture: Schema.NullOr(Schema.String),
  framed: Schema.Boolean,
  next: Schema.Boolean,
  folder: Schema.NullOr(Schema.String),
  placedAt: Schema.Finite,
  watched: Schema.Finite,
  savedAt: Schema.Finite,
  readyAt: Schema.NullOr(Schema.Finite),
  state: ItemState,
  progress: Schema.Finite,
  error: Schema.NullOr(Schema.String),
  duration: Schema.NullOr(Schema.Finite),
  language: Schema.NullOr(Schema.String),
  file: Schema.NullOr(Schema.String),
  fileUrl: Schema.NullOr(Schema.String),
  size: Schema.NullOr(Schema.Finite),
  edit: Schema.NullOr(Edit),
  trimmedUrl: Schema.NullOr(Schema.String),
  pictureUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type Item = typeof Item.Type;

export const TrimChoice = Choice.annotate({
  description:
    'How much to trim: "fillers" takes out only um, uh and the like and keeps every pause; "light" also shortens long pauses and takes out ads and asks to like or subscribe; "normal" also takes out greetings, small talk, repeats and tangents; "heavy" also takes out anecdotes, known background and long introductions.',
});

export const WantChoice = Want.annotate({
  description:
    'What to keep of it. "ready": a video is downloaded, trimmed into a shorter copy beside the original, and summed up with a transcript; a page is kept as text to read, with a summary. "summary": only the summary, and a video’s transcript; no video and no text. "download": the video as it is and nothing else; a page has no such choice and is taken as "ready".',
});

export const Version = Schema.Literals(['original', 'trimmed']).annotate({
  description:
    'Which video: "original", as downloaded, or "trimmed". Left out, the trimmed one when it is ready, else the original.',
});
export type Version = typeof Version.Type;

export const Line = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  text: Schema.String,
});
export type Line = typeof Line.Type;

export const Transcript = Schema.Struct({
  id: Schema.String,
  version: Version,
  ready: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
  language: Schema.NullOr(Schema.String),
  lines: Schema.Array(Line),
});
export type Transcript = typeof Transcript.Type;

export const Point = Schema.Struct({
  text: Schema.String,
  at: Schema.NullOr(Schema.Finite),
  atOriginal: Schema.NullOr(Schema.Finite),
});
export type Point = typeof Point.Type;

export const Summary = Schema.Struct({
  id: Schema.String,
  ready: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
  overview: Schema.String,
  points: Schema.Array(Point),
  chapters: Schema.Array(Point),
});
export type Summary = typeof Summary.Type;

export const Cut = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  kind: Schema.Literals(['pause', 'filler', 'ad', 'ask', 'filler-talk']),
  reason: Schema.NullOr(Schema.String),
  text: Schema.NullOr(Schema.String),
});
export type Cut = typeof Cut.Type;

export const Cuts = Schema.Struct({
  id: Schema.String,
  ready: Schema.Boolean,
  cuts: Schema.Array(Cut),
});
export type Cuts = typeof Cuts.Type;

export const Block = Schema.Struct({
  kind: Schema.Literals(['heading', 'text', 'item', 'quote', 'code']),
  text: Schema.String,
});
export type Block = typeof Block.Type;

export const Text = Schema.Struct({
  id: Schema.String,
  ready: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
  blocks: Schema.Array(Block),
});
export type Text = typeof Text.Type;

export const Notes = Schema.Struct({
  summary: Summary,
  original: Transcript,
  trimmed: Transcript,
  cuts: Cuts,
  text: Text,
});
export type Notes = typeof Notes.Type;

export class ItemNotFound extends Schema.TaggedError<ItemNotFound>()(
  'ItemNotFound',
  { id: Schema.String },
) {}

export class NotALink extends Schema.TaggedError<NotALink>()('NotALink', {
  url: Schema.String,
}) {}

const Id = Schema.String.annotate({
  description: 'The id of the item, as list_items gives it.',
});

const ABOUT_ONE =
  'Each item has its id, kind (video or bookmark), want (what is kept of it: ready, summary or download), url, title, source (its channel or site), about (how its page describes it), picture (its web address or null), pictureUrl (where this Computer keeps a copy of it, or null) and framed (whether its site lets its page show inside another). next is true while it is in Up next, to watch or read now; else it is in the Vault, under folder, or Unsorted when folder is null. state is queued, downloading, ready or failed, with progress (0 to 1) and error; a bookmark is ready once its page is read and summed up. A video also has its duration in seconds, file and fileUrl once downloaded, size in bytes, watched (how much of it, 0 to 1), and edit, how far its trim is.';

export const saveItem = Action.mutation('save_item', {
  about: `Saves a link on this Computer, in Up next unless next is false, and gives it back at once. A video is downloaded there, one at a time, then trimmed into a shorter copy with a transcript and summary; any other page is kept as a bookmark, with its text to read and a summary. want keeps less than that. A link already saved, even written a little differently, is not saved twice: the one already saved comes back as it is. ${ABOUT_ONE}`,
  input: {
    url: Link,
    kind: Schema.optionalKey(
      Kind.annotate({
        description:
          'What it is, when its link does not tell: "video" downloads a video from the page, "bookmark" keeps only the link. Left out, it is told from the link.',
      }),
    ),
    next: Schema.optionalKey(
      Schema.Boolean.annotate({
        description:
          'Whether it goes in Up next. Left out, true; false puts it straight in the Vault.',
      }),
    ),
    folder: Schema.optionalKey(Folder),
    want: Schema.optionalKey(WantChoice),
    trim: Schema.optionalKey(TrimChoice),
  },
  output: Item,
  error: NotALink,
  risk: 'warning',
  example: {
    url: 'https://www.youtube.com/watch?v=8pTEmbeENF4',
    want: 'ready',
    trim: 'normal',
  },
});

export const listItems = Action.query('list_items', {
  about: `Every item saved on this Computer, the last placed first; next: true gives only Up next, next: false only the Vault, folder only that folder, and text only those with every word in their title, source, folder or description. ${ABOUT_ONE}`,
  input: {
    next: Schema.optionalKey(Schema.Boolean),
    folder: Schema.optionalKey(Folder),
    text: Schema.optionalKey(Schema.String),
  },
  output: Schema.Struct({ items: Schema.Array(Item) }),
});

export const itemInfo = Action.query('item_info', {
  about: `One item saved on this Computer, with how far its download and trim are. ${ABOUT_ONE}`,
  input: { id: Id },
  output: Item,
  error: ItemNotFound,
});

export const moveItem = Action.mutation('move_item', {
  about:
    'Moves an item and gives it back: next: true puts it in Up next, next: false means it is done and goes to the Vault, and folder puts it under that folder, or takes it out of its folder when null. What is left out stays; an item keeps its folder while it is in Up next, and goes back to it when done.',
  input: {
    id: Id,
    next: Schema.optionalKey(Schema.Boolean),
    folder: Schema.optionalKey(Schema.NullOr(Folder)),
  },
  output: Item,
  error: ItemNotFound,
  risk: 'safe',
});

export const renameFolder = Action.mutation('rename_folder', {
  about:
    'Renames a folder on this Computer; renamed to one that is there already, the two become one. Gives the items it moved.',
  input: { from: Folder, to: Folder },
  output: Schema.Struct({ items: Schema.Array(Item) }),
  risk: 'safe',
});

export const watchedItem = Action.mutation('watched_item', {
  for: 'rpc',
  input: {
    id: Id,
    watched: Schema.Finite.check(
      Schema.isGreaterThanOrEqualTo(0),
      Schema.isLessThanOrEqualTo(1),
    ),
  },
  output: Item,
  error: ItemNotFound,
  risk: 'safe',
});

export const retryItem = Action.mutation('retry_item', {
  about:
    'Tries an item again and gives it back: a video whose download, trim or summary failed is queued again, and a bookmark’s page is read and summed up again. Any other video comes back as it is.',
  input: { id: Id },
  output: Item,
  error: ItemNotFound,
  risk: 'warning',
  example: { id: 'trip' },
});

export const removeItem = Action.mutation('remove_item', {
  about:
    'Deletes an item for good: stops its download and trim, and deletes its files from this Computer.',
  input: { id: Id },
  output: Schema.Struct({ removed: Schema.String }),
  error: ItemNotFound,
  risk: 'danger',
  example: { id: 'abroad' },
});

export const wantItem = Action.mutation('want_item', {
  about:
    'Changes what is kept of an item, and gives it back at once; what is needed is downloaded or read again, and what is no longer wanted is deleted. The same choice as before changes nothing.',
  input: { id: Id, want: WantChoice },
  output: Item,
  error: ItemNotFound,
  risk: 'danger',
  example: { id: 'abroad', want: 'summary' },
});

export const trimItem = Action.mutation('trim_item', {
  about:
    'Trims a saved video on this Computer into a shorter copy, keeping the original, and answers at once: a video still downloading is trimmed once it is downloaded. Read how far it is with item_info: its edit says the state (queued, working, ready or failed), the step, the progress (0 to 1), what was missing, such as Claude, and once ready the trimmed length in seconds and the number of cuts. Trimming again with another choice replaces the trimmed copy. Nothing worth cutting leaves no trimmed copy, with 0 cuts. A bookmark comes back as it is.',
  input: { id: Id, choice: TrimChoice },
  output: Item,
  error: ItemNotFound,
  risk: 'warning',
  example: { id: 'talk', choice: 'light' },
});

export const cancelTrim = Action.mutation('cancel_trim', {
  about:
    'Stops trimming a video, or takes it off the queue to trim. A trimmed copy already made stays.',
  input: { id: Id },
  output: Item,
  error: ItemNotFound,
  risk: 'safe',
});

export const itemTranscript = Action.query('item_transcript', {
  about:
    'The transcript of a video, heard on this Computer as it is trimmed or summed up, as lines with their start and end in seconds of that video. English only. ready is false, with why, while there is none yet.',
  input: { id: Id, version: Schema.optionalKey(Version) },
  output: Transcript,
  error: ItemNotFound,
});

export const itemSummary = Action.query('item_summary', {
  about:
    'The summary Claude wrote of a trimmed video or a bookmark’s page: an overview and the key points, and a video’s chapters. In a video each has its time in seconds in the trimmed video (at) and the original (atOriginal). ready is false, with why, while there is none, as when Claude was not signed in.',
  input: { id: Id },
  output: Summary,
  error: ItemNotFound,
});

export const itemCuts = Action.query('item_cuts', {
  about:
    'What the trim took out of a video, in order: each cut with its start and end in seconds of the original, its kind (pause, filler, ad, ask or filler-talk), and for what Claude took out, why, and what was said. ready is false while it is not trimmed.',
  input: { id: Id },
  output: Cuts,
  error: ItemNotFound,
});

export const itemText = Action.query('item_text', {
  about:
    'The text of a bookmark’s page, as it was when it was read: its headings, paragraphs, list items, quotes and code, in order. ready is false, with why, while there is none, as when only its summary is kept.',
  input: { id: Id },
  output: Text,
  error: ItemNotFound,
});

export const itemNotes = Action.query('item_notes', {
  for: 'rpc',
  input: { id: Id, file: Schema.Boolean },
  output: Schema.Struct({ ...Notes.fields, url: Schema.NullOr(Schema.String) }),
  error: ItemNotFound,
});

export const watch = Action.stream('watch', {
  output: Schema.Array(Item),
});

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|igshid|si|feature|mc_cid|mc_eid)$/i;

const PLACE = /^#[!/]/;

export const cleanLink = (given: string): string | null => {
  const text = given.trim();
  const written = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(written);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  if (!PLACE.test(url.hash)) url.hash = '';
  url.search = new URLSearchParams(
    [...url.searchParams].filter(([key]) => !TRACKING.test(key)),
  ).toString();
  return url.href;
};

const YOUTUBE_PATH = /^\/(shorts|live|embed)\/([\w-]+)/;

const youtubeId = (url: URL, host: string) => {
  if (host === 'youtu.be') return /^\/([\w-]+)/.exec(url.pathname)?.[1] ?? null;
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  if (url.pathname === '/watch') return url.searchParams.get('v');
  return YOUTUBE_PATH.exec(url.pathname)?.[2] ?? null;
};

const vimeoId = (url: URL, host: string) => {
  if (host === 'vimeo.com')
    return /^\/(?:.+\/)?(\d+)\/?$/.exec(url.pathname)?.[1] ?? null;
  if (host === 'player.vimeo.com')
    return /^\/video\/(\d+)/.exec(url.pathname)?.[1] ?? null;
  return null;
};

export const sameLink = (link: string): string => {
  const url = new URL(link);
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const youtube = youtubeId(url, host);
  if (youtube !== null) return `youtube:${youtube}`;
  const vimeo = vimeoId(url, host);
  if (vimeo !== null) return `vimeo:${vimeo}`;
  const port = url.port === '' ? '' : `:${url.port}`;
  return `${host}${port}${url.pathname.replace(/\/+$/, '')}${url.search}${url.hash}`;
};

export const siteOf = (link: string) =>
  new URL(link).hostname.replace(/^www\./, '');

export const titleOf = (link: string) =>
  `${siteOf(link)}${new URL(link).pathname.replace(/\/+$/, '')}`;

const VIDEO_FILE = /\.(mp4|webm|mov|m4v|m3u8)$/i;

export const isVideoLink = (link: string) =>
  /^(youtube|vimeo):/.test(sameLink(link)) ||
  VIDEO_FILE.test(new URL(link).pathname);
