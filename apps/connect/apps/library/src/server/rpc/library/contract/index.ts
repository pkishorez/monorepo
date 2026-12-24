import { Schema } from 'effect';
import { Rpc } from 'effect/rpc';
import { defineAppContract, Refused } from '@kestack/connect-sdk/contract';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Shorten = Schema.Literals([
  'None',
  'Fillers',
  'Light',
  'Normal',
  'Heavy',
]);

export const Settings = Schema.Struct({
  shorten: Shorten,
  summary: Schema.Boolean,
});

export const Step = Schema.Literals([
  'Describe',
  'Download',
  'Listen',
  'FindCuts',
  'Cut',
  'Summarise',
]);

export const Tool = Schema.Literals(['yt-dlp', 'ffmpeg', 'Claude Code']);

export const ToolState = Schema.Literals([
  'Checking',
  'Ready',
  'Missing',
  'SignedOut',
]);

export const Getting = Schema.NullOr(Schema.Literal('SpeechModel'));

export const Status = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal('Waiting'), step: Step }),
  Schema.Struct({
    _tag: Schema.Literal('Working'),
    step: Step,
    progress: Schema.Finite,
    getting: Getting,
  }),
  Schema.Struct({
    _tag: Schema.Literal('Failed'),
    step: Step,
    why: Schema.String,
  }),
  Schema.Struct({ _tag: Schema.Literal('Ready') }),
  Schema.Struct({ _tag: Schema.Literal('Deleting') }),
]);

const VideoFile = Schema.Struct({
  path: Schema.String,
  size: Schema.Finite,
  seconds: Schema.Finite,
});

const Short = Schema.Struct({
  shorten: Shorten,
  cuts: Schema.Finite,
  file: Schema.NullOr(VideoFile),
});

export const Found = Schema.Struct({
  title: Schema.NullOr(Schema.String),
  channel: Schema.NullOr(Schema.String),
  seconds: Schema.NullOr(Schema.Finite),
  language: Schema.NullOr(Schema.String),
  picture: Schema.NullOr(Schema.String),
  original: Schema.NullOr(VideoFile),
  transcript: Schema.NullOr(Schema.Literals(['Captions', 'Speech'])),
  cutsFound: Schema.Boolean,
  short: Schema.NullOr(Short),
  summary: Schema.Boolean,
});

export const VideoFacts = Schema.Struct({
  videoId: Schema.String,
  youtubeId: Schema.String,
  addedAt: Schema.String,
  settings: Settings,
  ...Found.fields,
  notes: Schema.Finite,
});

export const VideoRow = Schema.Struct({
  ...VideoFacts.fields,
  status: Status,
});

const { videoId: _videoId, ...rowFields } = VideoRow.fields;

export const EVERY_VIDEO = 'videos';

export const Video = EntityESchema.make('Video', 'videoId', {
  list: Schema.String,
  ...rowFields,
}).build();

export const ToolSeen = Schema.Struct({
  tool: Tool,
  state: ToolState,
  checking: Schema.Boolean,
  fix: Schema.NullOr(
    Schema.Struct({
      text: Schema.String,
      command: Schema.NullOr(Schema.String),
    }),
  ),
});

const Line = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  text: Schema.String,
});

const Cut = Schema.Struct({
  start: Schema.Finite,
  end: Schema.Finite,
  kind: Schema.Literals(['Pause', 'Filler', 'Ad', 'Ask', 'FillerTalk']),
  reason: Schema.NullOr(Schema.String),
  text: Schema.NullOr(Schema.String),
});

const Mark = Schema.Struct({ text: Schema.String, at: Schema.Finite });

export const Summary = Schema.Struct({
  overview: Schema.String,
  points: Schema.Array(Mark),
  chapters: Schema.Array(Mark),
});

export const Notes = Schema.Struct({
  transcript: Schema.Array(Line),
  cuts: Schema.Array(Cut),
  summary: Schema.NullOr(Summary),
});

const VideoId = Schema.String.check(Schema.isUUID());

const After = { after: Schema.NullOr(Schema.String) };

const OneVideo = { videoId: VideoId };

export const LibraryContract = defineAppContract(
  Rpc.make('VideosAfter', {
    payload: After,
    success: Schema.Array(Video.entity),
    error: Refused,
  }),
  Rpc.make('Videos', {
    payload: After,
    success: Schema.Array(Video.entity),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Tools', {
    success: Schema.Array(ToolSeen),
    error: Refused,
    stream: true,
  }),
  Rpc.make('CheckTools', { error: Refused }),
  Rpc.make('AddVideo', {
    payload: {
      ...OneVideo,
      link: Schema.String,
      addedAt: Schema.String,
      settings: Settings,
    },
    success: Video.entity,
    error: Refused,
  }),
  Rpc.make('ChangeSettings', {
    payload: { ...OneVideo, settings: Settings },
    success: Video.entity,
    error: Refused,
  }),
  Rpc.make('RetryVideo', {
    payload: OneVideo,
    success: Video.entity,
    error: Refused,
  }),
  Rpc.make('DeleteVideo', {
    payload: OneVideo,
    success: Video.entity,
    error: Refused,
  }),
  Rpc.make('Notes', { payload: OneVideo, success: Notes, error: Refused }),
);

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const VIDEO_FOLDERS = ['shorts', 'live', 'embed'];

export const youtubeId = (link: string): string | null => {
  const text = link.trim();
  const whole = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(whole)) return null;
  const url = new URL(whole);
  if (url.username !== '' || url.password !== '' || url.port !== '')
    return null;
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean);
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const found =
    host === 'youtu.be'
      ? first
      : host !== 'youtube.com' && host !== 'youtube-nocookie.com'
        ? ''
        : first === 'watch'
          ? (url.searchParams.get('v') ?? '')
          : VIDEO_FOLDERS.includes(first)
            ? second
            : '';
  return YOUTUBE_ID.test(found) ? found : null;
};

export const youtubeLink = (id: string) =>
  `https://www.youtube.com/watch?v=${id}`;

const TOOLS_FOR: Readonly<Record<Step, ReadonlyArray<Tool>>> = {
  Describe: ['yt-dlp', 'ffmpeg'],
  Download: ['yt-dlp', 'ffmpeg'],
  Listen: ['yt-dlp', 'ffmpeg'],
  FindCuts: ['Claude Code'],
  Cut: ['ffmpeg'],
  Summarise: ['Claude Code'],
};

export const TOOLS = Tool.literals;

export const toolsFor = (step: Step) => TOOLS_FOR[step];

export const shortTime = (cuts: ReadonlyArray<Span>, time: number) =>
  cuts.reduce(
    (left, { start, end }) =>
      left - Math.max(0, Math.min(time, end) - Math.min(time, start)),
    time,
  );

export const originalTime = (cuts: ReadonlyArray<Span>, time: number) =>
  cuts.reduce(
    (at, { start, end }) => (start <= at ? at + end - start : at),
    time,
  );

export { Refused };

export interface Span {
  readonly start: number;
  readonly end: number;
}
export type Shorten = typeof Shorten.Type;
export type Settings = typeof Settings.Type;
export type Step = typeof Step.Type;
export type Tool = typeof Tool.Type;
export type ToolState = typeof ToolState.Type;
export type ToolSeen = typeof ToolSeen.Type;
export type Getting = typeof Getting.Type;
export type Status = typeof Status.Type;
export type VideoFile = typeof VideoFile.Type;
export type Found = typeof Found.Type;
export type VideoFacts = typeof VideoFacts.Type;
export type VideoRow = typeof VideoRow.Type;
export type Video = typeof Video.Type;
export type Cut = typeof Cut.Type;
export type Summary = typeof Summary.Type;
export type Notes = typeof Notes.Type;
