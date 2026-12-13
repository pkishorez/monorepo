import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Plugin,
  Transport,
  Files,
  Account,
  KeptFile,
} from '@kestack/connect-plugin/ui';
import {
  KeyState,
  Request,
  positions,
  journal,
  catalog,
  setup,
} from '../../../../actions.ts';
import { ExplainerPlugin } from '../../../../plugin.ts';

export const ExplainerReplica = Plugin.replica(ExplainerPlugin, {
  positions: { from: positions },
  journal: { from: journal },
  catalog: { from: catalog },
  setup: { from: setup },
});

const On = Schema.Struct({ computer: Schema.String });

export const ExplainerOn = Replica.read('ExplainerOn', {
  uses: [ExplainerReplica],
  args: On,
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ job: ExplainerReplica.at(computer).catalog })
        .orderBy(({ job }) => job.createdAt, 'desc'),
});

export const SetupOn = Replica.read('SetupOn', {
  uses: [ExplainerReplica],
  args: On,
  query:
    ({ computer }) =>
    (q) =>
      q.from({ setup: ExplainerReplica.at(computer).setup }),
});

export const JournalOn = Replica.read('JournalOn', {
  uses: [ExplainerReplica],
  args: On,
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ event: ExplainerReplica.at(computer).journal })
        .orderBy(({ event }) => event.at, 'asc'),
});

export const PositionsOn = Replica.read('PositionsOn', {
  uses: [ExplainerReplica],
  args: On,
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ event: ExplainerReplica.at(computer).positions })
        .orderBy(({ event }) => event.at, 'asc'),
});

export const Key = Schema.Redacted(Schema.String, { disallowJsonEncode: true });

export const Pending = Schema.Struct({
  id: Schema.String,
  lesson: Schema.Int,
  seconds: Schema.NullOr(Schema.Finite),
  done: Schema.NullOr(Schema.Boolean),
});
export type Pending = typeof Pending.Type;

const Draft = Schema.Struct({ ...Request.fields, topic: Schema.String });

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
    'Narrated lesson series made on one Computer. Home shows the lesson to continue and every series with its progress; a series opens as a page of its lessons; a lesson plays in the Watch, which shrinks to a mini player while you browse. Settings, setup and how a series was made sit behind their own pages.',
  requires: [ExplainerReplica, Transport, Files, Account],
  props: Plugin.One,
  model: {
    kept: Schema.Array(KeptFile),
    pending: Schema.Array(Pending),
    notice: Schema.String,
    problem: Schema.String,
    unsaved: Schema.Array(
      Schema.Struct({ id: Schema.String, request: Request }),
    ),
    draft: Schema.NullOr(Draft),
    folder: Schema.NullOr(Schema.String),
    history: Schema.Boolean,
    settings: Schema.Boolean,
    keyState: Schema.NullOr(KeyState),
    checking: Schema.Boolean,
    watching: Schema.NullOr(Watching),
  },
  data: {
    positions: PositionsOn.result,
    journal: JournalOn.result,
    series: ExplainerOn.result,
    setup: SetupOn.result,
  },
  message: {
    FilesChanged: { files: Schema.Array(KeptFile) },
    PendingChanged: { items: Schema.Array(Pending) },
    Notice: { text: Schema.String },
    Position: { id: Schema.String, lesson: Schema.Int, seconds: Schema.Finite },
    Linked: { url: Schema.String, src: Schema.String },
    LinkFailed: { url: Schema.String },
    WatchFailed: { url: Schema.String, done: Schema.Boolean },
    Configured: { state: KeyState, computer: Schema.String },
    Failed: {
      id: Schema.String,
      computer: Schema.String,
      request: Schema.Union([Request, Schema.String]),
    },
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
      'Open Settings: the video tools on this Computer and the OpenRouter key',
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
    KeySubmitted: asked(
      { token: Key },
      'Save the OpenRouter key typed in the password field, as a one-use redacted value',
    ),
    KeyRemoved: asked({}, 'Remove the saved OpenRouter key from this Computer'),
    Opened: asked({}, 'Open the form for a new series'),
    Closed: asked({}, 'Close the new series form without creating it'),
    Edited: asked(
      Draft.fields,
      'Set the topic, agent, model, narrator and direction of the new series',
    ),
    Submitted: asked({}, 'Create the new series on this Computer'),
    Retried: asked(
      { id: Schema.String },
      'Make a failed series again from its first unfinished lesson',
    ),
    Resent: asked(
      { id: Schema.String },
      'Send a series the Computer never confirmed again, with its first id',
    ),
    Dismissed: asked(
      { id: Schema.String },
      'Forget a series the Computer never confirmed',
    ),
  },
});
