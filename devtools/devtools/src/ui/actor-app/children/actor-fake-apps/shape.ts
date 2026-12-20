import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { KnownFakeApps, OpenTabs } from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

const Folder = { folder: Schema.String };

export const FakeAppsShape = Actor.define('FakeApps', {
  description:
    'The apps DevTools runs in fake mode and those it ran, starting and stopping one, and every tab open now',
  requires: [DevtoolsServer, KnownFakeApps, OpenTabs],
  data: { known: KnownFakeApps.data, open: OpenTabs.data },
  model: {
    stopping: Schema.Array(Schema.String),
    unstopped: Schema.NullOr(
      Schema.Struct({ folder: Schema.String, message: Schema.String }),
    ),
  },
  state: {
    Idle: {},
    Choosing: {},
    Building: { folder: Schema.String, line: Schema.String },
    Failed: { folder: Schema.String, message: Schema.String },
  },
  message: {
    StartAsked: Schema.Struct({}).annotate({
      title: 'Start an app',
      description: 'Asks which folder to start a Fake App from',
    }),
    FolderChosen: Schema.Struct(Folder).annotate({
      title: 'Choose a folder',
      description:
        'Builds the app of a folder, an absolute path, and runs it in fake mode',
    }),
    RecentChosen: Schema.Struct(Folder).annotate({
      title: 'Start a recent app',
      description: 'Builds an app that ran before and runs it in fake mode',
    }),
    ForgetAsked: Schema.Struct(Folder).annotate({
      title: 'Remove from Recent',
      description: 'Forgets that the app of a folder ran',
    }),
    Forgotten: {},
    Dismissed: Schema.Struct({}).annotate({
      title: 'Dismiss',
      description:
        'Closes the question of which folder, or puts a failed start away',
    }),
    BuildCancelled: Schema.Struct({}).annotate({
      title: 'Cancel the build',
      description: 'Ends the build under way, and leaves nothing behind',
    }),
    RetryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Builds the folder that failed again',
    }),
    Progressed: { line: Schema.String },
    Started: {},
    Refused: { message: Schema.String },
    StopAsked: Schema.Struct(Folder).annotate({
      title: 'Stop an app',
      description: 'Stops the Fake App of a folder and deletes its build',
    }),
    Stopped: Folder,
    StopRefused: { folder: Schema.String, message: Schema.String },
  },
});
