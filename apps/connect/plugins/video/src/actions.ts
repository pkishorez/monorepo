import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';
import { Choice, Edit, VideoState } from './tables.ts';

export const LINK_MAX = 2048;

export const Link = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(LINK_MAX),
).annotate({
  description:
    'The address of a video page or file, such as https://www.youtube.com/watch?v=… or https://vimeo.com/…. One without https:// is taken as https.',
});

export const Video = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.NullOr(Schema.String),
  channel: Schema.NullOr(Schema.String),
  duration: Schema.NullOr(Schema.Finite),
  thumbnail: Schema.NullOr(Schema.String),
  state: VideoState,
  progress: Schema.Finite,
  error: Schema.NullOr(Schema.String),
  file: Schema.NullOr(Schema.String),
  fileUrl: Schema.NullOr(Schema.String),
  size: Schema.NullOr(Schema.Finite),
  savedAt: Schema.Finite,
  readyAt: Schema.NullOr(Schema.Finite),
  edit: Schema.optionalKey(Schema.NullOr(Edit)),
  trimmedUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
  language: Schema.optionalKey(Schema.NullOr(Schema.String)),
});
export type Video = typeof Video.Type;

export const TrimChoice = Choice.annotate({
  description:
    'How much to trim: "fillers" takes out only um, uh and the like and keeps every pause; "light" also shortens long pauses and takes out ads and asks to like or subscribe; "normal" also takes out greetings, small talk, repeats and tangents; "heavy" also takes out anecdotes, known background and long introductions.',
});

export const Version = Schema.Literals(['original', 'trimmed']).annotate({
  description:
    'Which video: "original", as downloaded, or "trimmed". Left out, the trimmed one when it is ready, else the original.',
});

export const Line = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  text: Schema.String,
});
export type Line = typeof Line.Type;

export const Transcript = Schema.Struct({
  id: Schema.String,
  version: Schema.Literals(['original', 'trimmed']),
  ready: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
  language: Schema.NullOr(Schema.String),
  lines: Schema.Array(Line),
});
export type Transcript = typeof Transcript.Type;

export const Mark = Schema.Struct({
  text: Schema.String,
  at: Schema.Finite,
  atOriginal: Schema.Finite,
});
export type Mark = typeof Mark.Type;

export const Summary = Schema.Struct({
  id: Schema.String,
  ready: Schema.Boolean,
  why: Schema.NullOr(Schema.String),
  overview: Schema.String,
  points: Schema.Array(Mark),
  chapters: Schema.Array(Mark),
});
export type Summary = typeof Summary.Type;

export class VideoNotFound extends Schema.TaggedError<VideoNotFound>()(
  'VideoNotFound',
  { id: Schema.String },
) {}

export class NotALink extends Schema.TaggedError<NotALink>()('NotALink', {
  url: Schema.String,
}) {}

const Id = Schema.String.annotate({
  description: 'The id of the video, as list_videos gives it.',
});

const ABOUT_ONE =
  'Each video has its id, url, title, channel and duration in seconds (null until known), thumbnail (a url or null), state (queued, downloading, ready or failed), progress (0 to 1), error (why it failed, or null), file (its path among the Files, once ready), fileUrl (where its file plays from on this Computer, once ready), size in bytes, and when it was saved and became ready (ms since the epoch).';

export const saveVideo = Action.make('save_video', {
  about: `Saves a video link on this Computer and queues it to download there, one video at a time, and gives it back at once; with trim, it is trimmed once downloaded. A link already saved, even written a little differently, is not saved twice: the one already saved comes back. ${ABOUT_ONE}`,
  input: { url: Link, trim: Schema.optionalKey(TrimChoice) },
  output: Video,
  error: NotALink,
  changes: true,
});

export const listVideos = Action.make('list_videos', {
  about: `Every video saved on this Computer, newest first, with how far each download is. ${ABOUT_ONE}`,
  output: Schema.Struct({ videos: Schema.Array(Video) }),
});

export const videoInfo = Action.make('video_info', {
  about: `One video saved on this Computer: its title, channel, duration, state, progress, and once it is ready the url its file plays from. ${ABOUT_ONE}`,
  input: { id: Id },
  output: Video,
  error: VideoNotFound,
});

export const retryVideo = Action.make('retry_video', {
  about:
    'Queues a video whose download failed to download again, and gives it back. A video that did not fail comes back as it is.',
  input: { id: Id },
  output: Video,
  error: VideoNotFound,
  changes: true,
});

export const removeVideo = Action.make('remove_video', {
  about:
    'Removes a video for good: stops its download if it is downloading, and deletes its file from this Computer.',
  input: { id: Id },
  output: Schema.Struct({ removed: Schema.String }),
  error: VideoNotFound,
  confirm: true,
});

export const trimVideo = Action.make('trim_video', {
  about:
    'Trims a saved video on this Computer into a shorter copy, keeping the original, and answers at once: a video still downloading is trimmed once it is downloaded. Read how far it is with video_info: its edit says the state (queued, working, ready or failed), the step, the progress (0 to 1), what was missing, such as Claude, and once ready the trimmed length in seconds and the number of cuts. Trimming again with another choice replaces the trimmed copy.',
  input: { id: Id, choice: TrimChoice },
  output: Video,
  error: VideoNotFound,
  changes: true,
});

export const cancelTrim = Action.make('cancel_trim', {
  about:
    'Stops trimming a video, or takes it off the queue to trim. A trimmed copy already made stays.',
  input: { id: Id },
  output: Video,
  error: VideoNotFound,
  changes: true,
});

export const videoTranscript = Action.make('video_transcript', {
  about:
    'The transcript of a video, heard on this Computer once it is trimmed, as lines with their start and end in seconds of that video. English only. ready is false, with why, while there is none yet.',
  input: { id: Id, version: Schema.optionalKey(Version) },
  output: Transcript,
  error: VideoNotFound,
});

export const videoSummary = Action.make('video_summary', {
  about:
    'The summary Claude wrote of a trimmed video: an overview, the key points and the chapters, each with its time in seconds in the trimmed video (at) and the original (atOriginal). ready is false, with why, while there is none, as when Claude was not signed in.',
  input: { id: Id },
  output: Summary,
  error: VideoNotFound,
});

export const watch = Action.stream('watch', {
  output: Schema.Array(Video),
});
