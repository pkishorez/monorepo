import { Schema } from 'effect';
import { Action } from '@kestack/connect-plugin';
import { VideoState } from './tables.ts';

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
});
export type Video = typeof Video.Type;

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
  about: `Saves a video link on this Computer and queues it to download there, one video at a time, and gives it back at once. A link already saved, even written a little differently, is not saved twice: the one already saved comes back. ${ABOUT_ONE}`,
  input: { url: Link },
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

export const watch = Action.stream('watch', {
  output: Schema.Array(Video),
});
