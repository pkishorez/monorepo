import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const STEPS = [
  'info',
  'download',
  'audio',
  'transcribe',
  'clean-up',
  'render',
  'transcripts',
  'summary',
] as const;

export const Step = Schema.Literals(STEPS);

export const Strength = Schema.Literals(['light', 'normal', 'heavy']);

export const VideoState = Schema.Literals([
  'queued',
  'running',
  'stopped',
  'failed',
  'done',
]);

export const Waiting = Schema.Literals(['setup', 'lane']);

export const StepState = Schema.Literals([
  'pending',
  'waiting',
  'running',
  'done',
  'failed',
]);

export const StepProgress = Schema.Struct({
  step: Step,
  state: StepState,
  progress: Schema.NullOr(Schema.Finite),
});

export const Removed = Schema.Struct({
  silence: Schema.Finite,
  fillers: Schema.Finite,
  ads: Schema.Finite,
  fillerTalk: Schema.Finite,
});

export const Outcome = Schema.Struct({
  duration: Schema.Finite,
  removed: Removed,
  cuts: Schema.Finite,
});

export const VideoAssets = Schema.Struct({
  thumbnail: Schema.NullOr(Schema.String),
  video: Schema.NullOr(Schema.String),
  original: Schema.NullOr(Schema.String),
  transcript: Schema.NullOr(Schema.String),
  transcriptFull: Schema.NullOr(Schema.String),
  summary: Schema.NullOr(Schema.String),
});

export const Video = EntityESchema.make('Video', 'id', {
  url: Schema.String,
  title: Schema.NullOr(Schema.String),
  channel: Schema.NullOr(Schema.String),
  duration: Schema.NullOr(Schema.Finite),
  strength: Strength,
  state: VideoState,
  waiting: Schema.NullOr(Waiting),
  steps: Schema.Array(StepProgress),
  latest: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.Struct({ step: Step, message: Schema.String })),
  result: Schema.NullOr(Outcome),
  assets: VideoAssets,
  bytes: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).build();

export const LogLine = EntityESchema.make('LogLine', 'id', {
  video: Schema.String,
  at: Schema.Finite,
  step: Schema.String,
  label: Schema.NullOr(Schema.String),
  text: Schema.String,
}).build();

export const Range = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
});

export const Line = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  text: Schema.String,
});

export const Transcript = Schema.Struct({
  full: Schema.Array(Line),
  trimmed: Schema.Array(Line),
});

export const CutKind = Schema.Literals([
  'silence',
  'fillers',
  'ad',
  'ask',
  'filler-talk',
]);

export const Removal = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  kind: CutKind,
  reason: Schema.optionalKey(Schema.String),
  text: Schema.optionalKey(Schema.String),
});

export const Cuts = Schema.Struct({
  kept: Schema.Array(Range),
  removed: Schema.Array(Removal),
});

const Moment = { at: Schema.Finite, atOriginal: Schema.Finite };

export const Summary = Schema.Struct({
  overview: Schema.String,
  points: Schema.Array(Schema.Struct({ text: Schema.String, ...Moment })),
  chapters: Schema.Array(Schema.Struct({ title: Schema.String, ...Moment })),
});

export const Detail = EntityESchema.make('Detail', 'id', {
  transcript: Schema.NullOr(Transcript),
  summary: Schema.NullOr(Summary),
  cuts: Schema.NullOr(Cuts),
  updatedAt: Schema.Finite,
}).build();

export const Clip = Schema.Struct({
  ref: Schema.String,
  removed: Schema.Array(Range),
});

export const Browser = Schema.Literals([
  'brave',
  'chrome',
  'chromium',
  'edge',
  'firefox',
  'opera',
  'safari',
  'vivaldi',
  'whale',
]);

export const SetupStepName = Schema.Literals([
  'ffmpeg',
  'ffprobe',
  'yt-dlp',
  'claude',
  'cookies',
  'speech-runtime',
  'speech-model',
  'ready',
]);

export const SetupStatus = Schema.Union([
  Schema.TaggedStruct('Pending', {}),
  Schema.TaggedStruct('Running', {
    percent: Schema.NullOr(Schema.Finite),
    detail: Schema.String,
  }),
  Schema.TaggedStruct('Done', { detail: Schema.NullOr(Schema.String) }),
  Schema.TaggedStruct('Warning', {
    message: Schema.String,
    browsers: Schema.Array(Browser),
  }),
  Schema.TaggedStruct('Blocked', {
    message: Schema.String,
    instruction: Schema.String,
    command: Schema.NullOr(Schema.String),
  }),
]);

export const SetupStep = Schema.Struct({
  name: SetupStepName,
  title: Schema.String,
  status: SetupStatus,
});

export const SetupState = Schema.Struct({
  ready: Schema.Boolean,
  running: Schema.Boolean,
  steps: Schema.Array(SetupStep),
});

export class VideoNotFound extends Schema.TaggedError<VideoNotFound>()(
  'VideoNotFound',
  { id: Schema.String },
) {}

export class NotYouTube extends Schema.TaggedError<NotYouTube>()('NotYouTube', {
  url: Schema.String,
}) {}

export class VideoExists extends Schema.TaggedError<VideoExists>()(
  'VideoExists',
  { id: Schema.String },
) {}

export class NotReady extends Schema.TaggedError<NotReady>()('NotReady', {
  id: Schema.String,
  message: Schema.String,
}) {}

export class ClipFailed extends Schema.TaggedError<ClipFailed>()('ClipFailed', {
  id: Schema.String,
  n: Schema.Int,
  message: Schema.String,
}) {}

export class CookiesFailed extends Schema.TaggedError<CookiesFailed>()(
  'CookiesFailed',
  { message: Schema.String },
) {}

const Id = Schema.NonEmptyString;

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const BEFORE_ID = new Set(['shorts', 'live', 'embed', 'v']);

export const videoIdOf = (url: string): string | null => {
  const link = url.trim();
  let parsed: URL;
  try {
    parsed = new URL(/^[a-z]+:\/\//i.test(link) ? link : `https://${link}`);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  const [first, second] = parsed.pathname
    .split('/')
    .filter((part) => part !== '');
  const id =
    host === 'youtu.be'
      ? first
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? first === 'watch'
          ? parsed.searchParams.get('v')
          : first !== undefined && BEFORE_ID.has(first)
            ? second
            : null
        : null;
  return id !== null && id !== undefined && YOUTUBE_ID.test(id) ? id : null;
};

export const Url = Schema.Trim.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(2_000),
);

export const VideoApi = RpcGroup.make(
  Rpc.make('Videos', {
    payload: { '>': Schema.NullOr(Video.entity) },
    success: Schema.Array(Video.entity),
    stream: true,
  }),
  Rpc.make('Detail', {
    payload: { id: Id, '>': Schema.NullOr(Detail.entity) },
    success: Schema.Array(Detail.entity),
    stream: true,
  }),
  Rpc.make('Log', {
    payload: { id: Id, '>': Schema.NullOr(LogLine.entity) },
    success: Schema.Array(LogLine.entity),
    stream: true,
  }),
  Rpc.make('Create', {
    payload: { url: Url, strength: Strength },
    success: Video.entity,
    error: Schema.Union([NotYouTube, VideoExists]),
  }),
  Rpc.make('Stop', {
    payload: { id: Id },
    success: Video.entity,
    error: VideoNotFound,
  }),
  Rpc.make('Resume', {
    payload: { id: Id },
    success: Video.entity,
    error: VideoNotFound,
  }),
  Rpc.make('Delete', {
    payload: { id: Id },
    success: Schema.Void,
    error: VideoNotFound,
  }),
  Rpc.make('MakeClip', {
    payload: { id: Id, n: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)) },
    success: Clip,
    error: Schema.Union([VideoNotFound, NotReady, ClipFailed]),
  }),
  Rpc.make('Setup', { success: SetupState, stream: true }),
  Rpc.make('RetrySetup', { success: Schema.Void }),
  Rpc.make('SetCookies', {
    payload: { browser: Browser },
    success: Schema.Void,
    error: CookiesFailed,
  }),
);

const ById = Schema.Struct({
  id: Schema.String.annotate({
    description: 'The video id, as list_videos or create_video gives it.',
  }),
});

export const VideoListing = Schema.Struct({
  id: Schema.String,
  url: Schema.String,
  title: Schema.NullOr(Schema.String),
  state: VideoState,
  step: Schema.NullOr(Step),
  progress: Schema.NullOr(Schema.Finite),
  duration: Schema.NullOr(Schema.Finite),
  shortDuration: Schema.NullOr(Schema.Finite),
  error: Schema.NullOr(Schema.String),
  video: Schema.NullOr(Schema.String),
});

export const VideoTools = Toolkit.make(
  Tool.make('list_videos', {
    description:
      'Every video on this Computer, newest first: its id, link, title, state (queued, running, stopped, failed or done), the step it is on and how far (0 to 1), its length and the short length in seconds, and the asset ref of the short video once made.',
    parameters: Tool.EmptyParams,
    success: Schema.Struct({ videos: Schema.Array(VideoListing) }),
  }),
  Tool.make('create_video', {
    description:
      'Starts making a short video from a YouTube link: silences, fillers, sponsor reads and small talk are cut, and a transcript and a summary are written. It runs for minutes to hours; check it with list_videos.',
    parameters: Schema.Struct({
      url: Url.annotate({ description: 'A YouTube link to one video.' }),
      strength: Schema.optionalKey(Strength).annotate({
        description:
          'How much to cut: light (silences, fillers, ads), normal (also greetings, small talk, repeats; the default) or heavy (also anecdotes and background).',
      }),
    }),
    success: VideoListing,
    failure: Schema.Union([NotYouTube, VideoExists]),
  }),
  Tool.make('get_summary', {
    description:
      'The summary of a done video: an overview, its key points and its chapters, each at seconds of the short video.',
    parameters: ById,
    success: Schema.Struct({
      id: Schema.String,
      title: Schema.NullOr(Schema.String),
      summary: Summary,
    }),
    failure: Schema.Union([VideoNotFound, NotReady]),
  }),
  Tool.make('get_transcript', {
    description:
      'The transcript of a video, one line per sentence with its start in seconds: trimmed, at times of the short video, or full, at times of the original.',
    parameters: Schema.Struct({
      id: ById.fields.id,
      which: Schema.optionalKey(Schema.Literals(['trimmed', 'full'])).annotate({
        description: 'trimmed (the default) or full.',
      }),
    }),
    success: Schema.Struct({
      id: Schema.String,
      title: Schema.NullOr(Schema.String),
      lines: Schema.Array(Line),
    }),
    failure: Schema.Union([VideoNotFound, NotReady]),
  }),
);

export const VideoPlugin = Plugin.define({
  name: 'video',
  title: 'Video',
  about:
    'Turns a YouTube link into a shorter video, with silences, fillers, sponsor reads and small talk cut, plus its transcripts, a summary with chapters, and each cut with its reason.',
  api: VideoApi,
  tools: VideoTools,
});

export type Step = typeof Step.Type;
export type Strength = typeof Strength.Type;
export type VideoState = typeof VideoState.Type;
export type Waiting = typeof Waiting.Type;
export type StepState = typeof StepState.Type;
export type StepProgress = typeof StepProgress.Type;
export type Removed = typeof Removed.Type;
export type Outcome = typeof Outcome.Type;
export type VideoAssets = typeof VideoAssets.Type;
export type Video = typeof Video.Type;
export type LogLine = typeof LogLine.Type;
export type Range = typeof Range.Type;
export type Line = typeof Line.Type;
export type Transcript = typeof Transcript.Type;
export type CutKind = typeof CutKind.Type;
export type Removal = typeof Removal.Type;
export type Cuts = typeof Cuts.Type;
export type Summary = typeof Summary.Type;
export type Detail = typeof Detail.Type;
export type Clip = typeof Clip.Type;
export type Browser = typeof Browser.Type;
export type SetupStepName = typeof SetupStepName.Type;
export type SetupStatus = typeof SetupStatus.Type;
export type SetupStep = typeof SetupStep.Type;
export type SetupState = typeof SetupState.Type;
export type VideoListing = typeof VideoListing.Type;
