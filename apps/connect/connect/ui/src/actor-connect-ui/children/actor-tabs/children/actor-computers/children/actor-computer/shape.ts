import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  DeleteData,
  KnownComputers,
  KnownApps,
} from '../../../../../../../replica/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { WaitingUpdate } from '../../../../shared/index.ts';

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: how it is, which Apps it runs, and stopping, starting and removing it',
  requires: Replica.requires(KnownComputers, KnownApps, DeleteData),
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    updates: Schema.Array(WaitingUpdate),
  },
  message: {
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
    UpdateAsked: { app: Schema.String },
    AppOpened: { app: Schema.String },
    AppAdded: { app: Schema.String },
    AppRemoved: { app: Schema.String },
    DataUnwanted: { app: Schema.String },
    Changed: { to: Schema.Literals(['Running', 'Stopped', 'Removed']) },
  },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    deletions: DeleteData.transactions.data,
  },
});
