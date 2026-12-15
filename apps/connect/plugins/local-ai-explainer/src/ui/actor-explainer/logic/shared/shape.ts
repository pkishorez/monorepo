import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Files,
  KeptFile,
  Plugin,
  Replica,
  Transport,
} from '@kestack/connect-plugin/ui';
import { Catalog, Journal, Positions, Setup } from '../../../replica/index.ts';

const On = Schema.Struct({ computer: Schema.String });

export const ExplainerOn = Replica.query('ExplainerOn', {
  requires: { catalog: Catalog },
  args: On,
  query:
    ({ computer }, { catalog }) =>
    (q) =>
      q
        .from({ job: catalog.at({ computer }) })
        .orderBy(({ job }) => job.createdAt, 'desc'),
});

export const SetupOn = Replica.query('SetupOn', {
  requires: { setup: Setup },
  args: On,
  query:
    ({ computer }, { setup }) =>
    (q) =>
      q.from({ setup: setup.at({ computer }) }),
});

export const JournalOn = Replica.query('JournalOn', {
  requires: { journal: Journal },
  args: On,
  query:
    ({ computer }, { journal }) =>
    (q) =>
      q
        .from({ event: journal.at({ computer }) })
        .orderBy(({ event }) => event.at, 'asc'),
});

export const PositionsOn = Replica.query('PositionsOn', {
  requires: { positions: Positions },
  args: On,
  query:
    ({ computer }, { positions }) =>
    (q) =>
      q
        .from({ event: positions.at({ computer }) })
        .orderBy(({ event }) => event.at, 'asc'),
});

const Pending = Schema.Struct({
  id: Schema.String,
  lesson: Schema.Int,
  seconds: Schema.NullOr(Schema.Finite),
  done: Schema.NullOr(Schema.Boolean),
});

const Watching = Schema.Struct({
  id: Schema.String,
  lesson: Schema.Int,
  url: Schema.String,
  src: Schema.String,
  minimized: Schema.Boolean,
  problem: Schema.String,
  retry: Schema.NullOr(Schema.Boolean),
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ExplainerShape = Actor.define('Explainer', {
  description:
    'Narrated lesson series made on one Computer. Home shows the lesson to continue and every series with its progress; a series opens as a page of its lessons; a lesson plays in the Watch, which shrinks to a mini player while you browse. Settings, setup and how a series was made sit behind their own pages. A new series is asked for in the chat with the app’s agent.',
  requires: [
    ...Replica.requires(ExplainerOn, SetupOn, JournalOn, PositionsOn),
    Transport,
    Files,
  ],
  props: Plugin.One,
  model: {
    kept: Schema.Array(KeptFile),
    pending: Schema.Array(Pending),
    notice: Schema.String,
    problem: Schema.String,
    folder: Schema.NullOr(Schema.String),
    history: Schema.Boolean,
    settings: Schema.Boolean,
    watching: Schema.NullOr(Watching),
  },
  data: {
    positions: PositionsOn.data,
    journal: JournalOn.data,
    series: ExplainerOn.data,
    setup: SetupOn.data,
  },
  message: {
    FilesChanged: { files: Schema.Array(KeptFile) },
    PendingChanged: { items: Schema.Array(Pending) },
    Notice: { text: Schema.String },
    Position: { id: Schema.String, lesson: Schema.Int, seconds: Schema.Finite },
    Linked: { url: Schema.String, src: Schema.String },
    LinkFailed: { url: Schema.String },
    WatchFailed: { url: Schema.String, done: Schema.Boolean },
    Failed: { id: Schema.String, computer: Schema.String },
    SeriesOpened: asked(
      { id: Schema.String },
      'Open one series, by its id, as a page of its lessons',
    ),
    HistoryOpened: asked(
      {},
      'Open how the open series was made: each step the agent and the renderer took',
    ),
    SettingsOpened: asked(
      {},
      'Open Settings: the video tools on this Computer, and where its OpenRouter key is set',
    ),
    BackPressed: asked({}, 'Go back from the page on top'),
    LessonOpened: asked(
      { id: Schema.String, lesson: Schema.Int },
      'Play one finished lesson in the Watch over the app, by its series id and its index from 0',
    ),
    WatchMinimized: asked(
      { minimized: Schema.Boolean },
      'Shrink the Watch to the mini player and keep browsing, or open it full again',
    ),
    WatchClosed: asked({}, 'Stop the lesson playing and close the Watch'),
    Watched: asked(
      { id: Schema.String, lesson: Schema.Int, done: Schema.Boolean },
      'Mark one lesson of a series, by its index, watched or not watched',
    ),
    KeepRequested: asked(
      {
        files: Schema.Array(
          Schema.Struct({ url: Schema.String, title: Schema.String }),
        ),
        remove: Schema.Boolean,
      },
      'Keep lessons on this device to play offline, or remove the copies',
    ),
    FeedbackSent: asked(
      { id: Schema.String, lesson: Schema.Int, text: Schema.String },
      'Save a direction note for one lesson, read by the agent next time',
    ),
    Retried: asked(
      { id: Schema.String },
      'Make a failed series again from its first unfinished lesson',
    ),
  },
});
