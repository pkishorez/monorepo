import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { RunningFakeApps } from '../../../../../replica/index.js';
import { DevtoolsServer } from '../../../../../services/devtools-server/contract/index.js';

const Folder = { folder: Schema.String };

export const FakeAppsShape = Actor.define('FakeApps', {
  description: 'The apps DevTools runs in fake mode, starting and stopping one',
  requires: [DevtoolsServer, RunningFakeApps],
  data: { running: RunningFakeApps.data },
  model: {
    stopping: Schema.Array(Schema.String),
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Idle: {},
    Choosing: {},
    Building: { folder: Schema.String, line: Schema.String },
    Failed: { folder: Schema.String, message: Schema.String },
  },
  message: {
    StartAsked: Schema.Struct({}).annotate({
      description: 'Asks which folder to start a Fake App from',
    }),
    FolderChosen: Schema.Struct(Folder).annotate({
      description:
        'Builds the app of a folder, an absolute path, and runs it in fake mode',
    }),
    Dismissed: Schema.Struct({}).annotate({
      description:
        'Closes the question, cancels the build, or puts its failure away',
    }),
    Progressed: { line: Schema.String },
    Started: {},
    Refused: { message: Schema.String },
    StopAsked: Schema.Struct(Folder).annotate({
      description: 'Stops the Fake App of a folder and deletes its build',
    }),
    Stopped: Folder,
    StopRefused: { folder: Schema.String, message: Schema.String },
  },
});
