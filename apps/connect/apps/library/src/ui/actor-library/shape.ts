import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  AppServers,
  Computers,
  Files,
  Screen,
  Things,
  Updates,
} from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddVideo,
  DeleteVideo,
  LastAdded,
  LastChoice,
  RetryVideo,
  ToolsOn,
  VideoList,
  VideoNotes,
} from '../replica/index.ts';
import { Settings } from '../../server/rpc/library/contract/index.ts';

const COMPUTER_ID = Schema.String.annotate({ examples: ['ada-macbook'] });

const VIDEO_ID = Schema.String.annotate({
  examples: ['0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f'],
});

const WHY = Schema.String.annotate({
  examples: ['Ada-Mini cannot be reached'],
});

const LINK = Schema.String.annotate({
  examples: ['https://youtu.be/jNQXAC9IVRw', 'bees', ''],
});

const Picked = Settings.annotate({
  examples: [{ shorten: 'Light', summary: false }],
});

const OneVideo = { computerId: COMPUTER_ID, videoId: VIDEO_ID };

export const LibraryShape = Actor.define('Library', {
  description:
    'The Library: every video of the Computers shown, a dialog to add one, and the video that is open',
  requires: [
    Computers,
    Updates,
    AppServers,
    Files,
    Screen,
    Things,
    ...Replica.requires(
      VideoList,
      ToolsOn,
      VideoNotes,
      LastAdded,
      LastChoice,
      AddVideo,
      DeleteVideo,
      RetryVideo,
    ),
  ],
  model: {
    problem: Schema.NullOr(Schema.String),
    opened: Schema.NullOr(Schema.Struct(OneVideo)),
    isVideoOpen: Schema.Boolean,
  },
  data: {
    computers: Computers.data,
    release: Updates.data,
    videos: Computers.eachData(VideoList),
    tools: Computers.eachData(ToolsOn),
    files: Files.data,
    last: LastChoice.data,
    thing: Things.data,
  },
  state: {
    Listing: {},
    TitleOpen: {},
    Adding: {
      link: Schema.String,
      settings: Schema.NullOr(Settings),
      computerId: Schema.NullOr(Schema.String),
      problem: Schema.NullOr(Schema.String),
    },
    Deleting: { computerId: Schema.String, videoId: Schema.String },
  },
  message: {
    TitleOpened: Schema.Struct({}).annotate({
      title: 'Open the title',
      description: 'Opens the drawer with the Computers and about this App',
    }),
    TitleClosed: Schema.Struct({}).annotate({
      title: 'Close the title',
      description: 'Closes that drawer',
    }),
    ComputerChosen: Schema.Struct({
      computerId: Schema.NullOr(COMPUTER_ID),
    }).annotate({
      title: 'Choose a Computer',
      description: 'Shows the videos of one Computer, or of all for null',
    }),
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description: 'Asks Cloud again whether an update of this App waits',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description: 'Moves this App alone to its newest, on every Computer',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop the build',
      description: 'Ends the build of this App while it runs from a folder',
    }),
    AddOpened: Schema.Struct({}).annotate({
      title: 'Add a video',
      description: 'Opens the dialog to add a video',
    }),
    LinkChanged: Schema.Struct({ link: LINK }).annotate({
      title: 'Write the link',
      description: 'Changes the link in the dialog',
    }),
    SettingsPicked: Schema.Struct({ settings: Picked }).annotate({
      title: 'Pick what is done to it',
      description:
        'Says how much the new video is shortened, and whether it is summed up',
    }),
    PlacePicked: Schema.Struct({ computerId: COMPUTER_ID }).annotate({
      title: 'Pick where it goes',
      description: 'Says which Computer the new video will be on',
    }),
    AddConfirmed: Schema.Struct({
      computerId: COMPUTER_ID,
      settings: Picked,
    }).annotate({
      title: 'Add it',
      description:
        'Adds the video to that Computer and closes the dialog; a wrong link says why and stays',
    }),
    AddClosed: Schema.Struct({}).annotate({
      title: 'Close the dialog',
      description: 'Closes the dialog without adding anything',
    }),
    VideoOpened: Schema.Struct(OneVideo).annotate({
      title: 'Open a video',
      description: 'Opens the page of one video',
    }),
    VideoClosed: Schema.Struct({}).annotate({
      title: 'Go back to the list',
      description:
        'Closes the page of the open video, which stays as it is to be brought back',
    }),
    ToolsChecked: Schema.Struct({ computerId: COMPUTER_ID }).annotate({
      title: 'Check the tools again',
      description: 'Has that Computer look for the tools it is missing',
    }),
    RetryAsked: Schema.Struct(OneVideo).annotate({
      title: 'Try again',
      description: 'Does the step of that video that failed once more',
    }),
    DeleteOpened: Schema.Struct(OneVideo).annotate({
      title: 'Delete a video',
      description: 'Asks before the video is deleted',
    }),
    DeleteConfirmed: Schema.Struct({}).annotate({
      title: 'Delete it for good',
      description: 'Deletes the video from its Computer and from this device',
    }),
    DeleteClosed: Schema.Struct({}).annotate({
      title: 'Keep the video',
      description: 'Closes the question without deleting anything',
    }),
    ThingFound: OneVideo,
    ThingLeft: {},
    VideoDeleted: OneVideo,
    AddFailed: {
      computerId: COMPUTER_ID,
      link: LINK,
      settings: Picked,
      why: WHY,
    },
    ChangeFailed: { why: WHY },
    NoticeGone: {},
  },
});
