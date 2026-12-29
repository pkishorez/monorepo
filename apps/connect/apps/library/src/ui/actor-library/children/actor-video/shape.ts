import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { AppServers, Files, Screen, KeptFile } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import {
  Settings,
  ToolSeen,
} from '../../../../server/rpc/library/contract/index.ts';
import {
  ChangeSettings,
  Positions,
  PositionsOn,
  RetryVideo,
  VideoNotes,
} from '../../../replica/index.ts';
import { Place, VideoRow } from '../../shared/index.ts';

const Version = Schema.Literals(['Short', 'Original']);

const Page = Schema.Literals(['Transcript', 'Cuts']);

const Time = Schema.Number.annotate({ examples: [0, 12] }).check(
  Schema.isFinite(),
);

const Picked = Settings.annotate({
  examples: [{ shorten: 'Light', summary: false }],
});

const Why = Schema.String.annotate({
  examples: ['Ada-Mini cannot be reached'],
});

export type Version = typeof Version.Type;

export type Page = typeof Page.Type;

export const VideoShape = Actor.define('Video', {
  description:
    'One video, open on the whole screen: its player, what it says, what was cut, and what can be done with it',
  requires: [
    AppServers,
    Files,
    Screen,
    ...Replica.requires(
      VideoNotes,
      Positions,
      PositionsOn,
      ChangeSettings,
      RetryVideo,
    ),
  ],
  props: {
    computer: Place,
    namesComputer: Schema.Boolean,
    video: VideoRow,
    files: Schema.Array(KeptFile),
    tools: Schema.Array(ToolSeen),
    isOpen: Schema.Boolean,
  },
  model: {
    problem: Schema.NullOr(Schema.String),
    page: Schema.NullOr(Page),
    isPageOpen: Schema.Boolean,
    picked: Schema.NullOr(Version),
    source: Schema.NullOr(
      Schema.Struct({ version: Version, url: Schema.String }),
    ),
    opening: Schema.Struct({ count: Schema.Int, triesLeft: Schema.Int }),
    time: Schema.NullOr(Schema.Finite),
    playing: Schema.Boolean,
    asked: Schema.Struct({
      count: Schema.Int,
      time: Schema.NullOr(Schema.Finite),
      play: Schema.Boolean,
    }),
  },
  data: { notes: VideoNotes.data },
  state: { Open: {}, Changing: { settings: Settings }, Deleting: {} },
  message: {
    BackAsked: Schema.Struct({}).annotate({
      title: 'Go back to the Library',
      description: 'Closes the video',
    }),
    PageOpened: Schema.Struct({ page: Page }).annotate({
      title: 'Open the transcript or the cuts',
      description: 'Opens one more page about this video',
    }),
    PageClosed: Schema.Struct({}).annotate({
      title: 'Go back to the video',
      description:
        'Closes the transcript or the cuts, which stay as they are to be brought back',
    }),
    VersionPicked: Schema.Struct({ version: Version }).annotate({
      title: 'Pick the short or the original',
      description: 'Plays the other version from the same moment',
    }),
    MomentPicked: Schema.Struct({ time: Time }).annotate({
      title: 'Go to a moment',
      description:
        'Plays from that second of the original, in the version that plays',
    }),
    CutPicked: Schema.Struct({ time: Time }).annotate({
      title: 'Hear what was cut',
      description: 'Plays the original from the second where a cut begins',
    }),
    PlayToggled: Schema.Struct({}).annotate({
      title: 'Play or pause',
      description: 'Plays the video, or pauses it',
    }),
    PlayAgainAsked: Schema.Struct({}).annotate({
      title: 'Try to play again',
      description: 'Opens the video again after it could not be played',
    }),
    KeepAsked: Schema.Struct({}).annotate({
      title: 'Keep on this device',
      description: 'Keeps the version shown on this device',
    }),
    ForgetAsked: Schema.Struct({}).annotate({
      title: 'Remove from this device',
      description: 'Takes the version shown off this device',
    }),
    ChangeOpened: Schema.Struct({}).annotate({
      title: 'Change the settings',
      description: 'Asks how much to shorten it, and whether to sum it up',
    }),
    SettingsPicked: Schema.Struct({ settings: Picked }).annotate({
      title: 'Pick other settings',
      description: 'Changes the settings asked for, before they are saved',
    }),
    ChangeConfirmed: Schema.Struct({}).annotate({
      title: 'Save the settings',
      description: 'Makes the video again by the settings picked',
    }),
    RetryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Does the step that failed once more',
    }),
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check the tools again',
      description: 'Has the Computer look for the tool that is missing',
    }),
    DeleteOpened: Schema.Struct({}).annotate({
      title: 'Delete this video',
      description: 'Asks before the video is deleted',
    }),
    DeleteConfirmed: Schema.Struct({}).annotate({
      title: 'Delete it for good',
      description: 'Deletes the video from its Computer and from this device',
    }),
    QuestionClosed: Schema.Struct({}).annotate({
      title: 'Leave it as it is',
      description: 'Closes the question without changing anything',
    }),
    SourceOpened: {
      version: Version,
      url: Schema.String.annotate({ examples: ['blob:a', 'blob:b'] }),
      time: Time,
    },
    FileReached: {},
    SourceLost: {},
    Played: { time: Time },
    PlayingChanged: { playing: Schema.Boolean },
    ChangeFailed: { why: Why },
    NoticeGone: {},
  },
  emits: {
    Closed: {},
    Deleted: { computerId: Schema.String, videoId: Schema.String },
    ToolsChecked: { computerId: Schema.String },
  },
});
