import { Effect, Schema } from 'effect';
import {
  collection,
  defineAppContract,
  mutation,
  Refused,
  single,
} from '@kestack/connect-sdk/contract';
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
  version: Schema.Finite,
  transcript: Schema.Array(Line),
  cuts: Schema.Array(Cut),
  summary: Schema.NullOr(Summary),
});

const VideoId = Schema.String.check(Schema.isUUID());

const OneVideo = { videoId: VideoId };

export const FIRST_SETTINGS: Settings = { shorten: 'Normal', summary: true };

const SettingsForAi = Settings.annotate({
  description:
    'How much of the video is cut out, and whether it is summed up. None keeps it whole, Fillers cuts only pauses and filler words, and Light, Normal and Heavy also cut adverts and talk that says little.',
});

export const LibraryContract = defineAppContract({
  Videos: collection({
    entity: Video,
    mcp: 'The YouTube videos kept on this Computer, with how far each is and what was made of it.',
    card: ({ title, youtubeId, channel, seconds, picture }) => ({
      title: titleWords(title, youtubeId),
      line:
        [channel, seconds === null ? null : clock(seconds)]
          .filter((part) => part !== null)
          .join(' · ') || null,
      picture,
    }),
  }),
  Tools: single({
    output: Schema.Struct({ tools: Schema.Array(ToolSeen) }),
    live: true,
  }),
  CheckTools: mutation({}),
  AddVideo: mutation({
    input: {
      videoId: VideoId.pipe(
        Schema.withDecodingDefaultKey(Effect.sync(() => crypto.randomUUID())),
      ),
      link: Schema.String,
      addedAt: Schema.String.pipe(
        Schema.withDecodingDefaultKey(
          Effect.sync(() => new Date().toISOString()),
        ),
      ),
      settings: SettingsForAi.pipe(
        Schema.withDecodingDefaultKey(Effect.succeed(FIRST_SETTINGS)),
      ),
    },
    changes: Video,
    mcp: {
      does: 'change',
      description:
        'Keeps a YouTube video, from its link: downloads it, writes down what is said, shortens it and sums it up. This takes minutes; the list of videos says how far it is.',
    },
  }),
  ChangeSettings: mutation({
    input: { ...OneVideo, settings: SettingsForAi },
    changes: Video,
    mcp: {
      does: 'change',
      description: 'Shortens a video more or less, or sums it up.',
    },
  }),
  RetryVideo: mutation({
    input: OneVideo,
    changes: Video,
    mcp: {
      does: 'change',
      description: 'Does the step of a video that failed once more.',
    },
  }),
  DeleteVideo: mutation({
    input: OneVideo,
    changes: Video,
    mcp: {
      does: 'delete',
      description: 'Deletes a video and everything made of it, for good.',
    },
  }),
  Notes: single({ input: OneVideo, output: Notes }),
  Transcript: single({
    input: {
      ...OneVideo,
      from: Schema.Int.pipe(
        Schema.withDecodingDefaultKey(Effect.succeed(0)),
      ).annotateKey({ description: 'The line to begin at, 0 for the first' }),
    },
    output: Schema.Struct({
      lines: Schema.Array(Mark),
      next: Schema.NullOr(Schema.Int),
    }),
    mcp: 'What is said in a video, each line with its time in seconds, a part at a time: ask again from `next` until it is null.',
  }),
  Summary: single({
    input: OneVideo,
    output: Summary,
    mcp: 'What a video is about: an overview, its main points and its chapters, each with its time in seconds.',
  }),
});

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

export const titleWords = (title: string | null, id: string) =>
  title ?? youtubeLink(id).replace('https://www.', '');

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const rest = `${whole % 60}`.padStart(2, '0');
  return hours > 0
    ? `${hours}:${`${minutes}`.padStart(2, '0')}:${rest}`
    : `${minutes}:${rest}`;
};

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
