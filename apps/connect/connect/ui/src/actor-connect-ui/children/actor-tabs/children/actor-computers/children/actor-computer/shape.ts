import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  BuildLocalApp,
  Computer,
  DeleteData,
  FoldersThere,
  KnownComputers,
  KnownApps,
  NewLocalApp,
} from '../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { WaitingUpdate } from '../../../../shared/index.ts';

const LocalAppId = Schema.String.annotate({
  examples: ['habits-local-x7k2'],
});

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: how it is, which Apps it runs, and stopping, starting and removing it',
  requires: [
    ConnectServer,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      DeleteData,
      BuildLocalApp,
      FoldersThere,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    updates: Schema.Array(WaitingUpdate),
  },
  model: { opened: Schema.Int },
  state: { Still: {}, FindingFolder: {} },
  message: {
    PageAsked: Schema.Struct({}).annotate({
      title: 'Open this Computer’s page',
      description: 'Shows the coding agents on it, and how each works.',
    }),
    FolderAsked: Schema.Struct({}).annotate({
      title: 'Add from a folder',
      description:
        'Looks through the folders of this Computer for an App being built there.',
    }),
    FolderDismissed: {},
    FolderChosen: NewLocalApp,
    ReloadAsked: Schema.Struct({ app: LocalAppId }).annotate({
      title: 'Reload a Local App',
      description: 'Builds the App again from its folder, and restarts it.',
    }),
    StopBuildAsked: Schema.Struct({ app: LocalAppId }).annotate({
      title: 'Stop a build',
      description: 'Ends the build of a Local App that is under way.',
    }),
    BuildAnswered: {
      why: Schema.NullOr(
        Schema.String.annotate({ examples: ['It is not here'] }),
      ),
    },
    OpenAsked: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Open an App',
      description: 'Goes to the App’s own tab.',
    }),
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description: 'Asks Cloud again whether an update of an App waits.',
    }),
    UpdateAsked: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Update an App',
      description: 'Moves the App to its newest, on every Computer.',
    }),
    AppAdded: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Add an App here',
      description: 'Adds an App to this Computer, and runs it.',
    }),
    AppRemoved: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Remove an App from here',
      description: 'Takes the App off this Computer. What it kept stays on it.',
    }),
    DeleteDataAsked: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Delete data',
      description:
        'Deletes for good what an App that no longer runs here kept on this Computer.',
    }),
    StopAsked: Schema.Struct({}).annotate({
      title: 'Stop this Computer',
      description: 'Stops everything Connect runs on it, until it is started.',
    }),
    StartAsked: Schema.Struct({}).annotate({
      title: 'Start this Computer',
      description: 'Runs its Apps again.',
    }),
    RemoveAsked: Schema.Struct({}).annotate({
      title: 'Remove this Computer',
      description:
        'Takes a stopped Computer off the list. What its Apps kept stays on it.',
    }),
  },
  emits: {
    PageOpened: {},
    UpdateAsked: { app: Schema.String },
    AppOpened: { app: Schema.String },
    AppAdded: { app: Schema.String },
    LocalAppAdded: NewLocalApp,
    AppRemoved: { app: Schema.String },
    Refused: { why: Schema.String },
    DataUnwanted: { app: Schema.String },
    Changed: { to: Schema.Literals(['Running', 'Stopped', 'Removed']) },
  },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    deletions: DeleteData.transactions.data,
  },
});
