import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  BuildLocalApp,
  Computer,
  DeleteData,
  FoldersThere,
  KnownAgents,
  KnownApps,
  KnownComputers,
  KnownFavourites,
  LocalAppsMade,
  MoveFavourite,
  NewLocalApp,
  ProvidersThere,
  RemoveAgent,
  RemoveFavourite,
  RenameAgent,
  SaveFavourite,
} from '../../../../../../../replica/index.ts';
import { Cloud } from '../../../../../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Place, WaitingUpdate, Went } from '../../../../shared/index.ts';

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: how it is, its Apps, its accounts and their models, and stopping, starting and removing it',
  requires: [
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      DeleteData,
      BuildLocalApp,
      FoldersThere,
      LocalAppsMade,
      KnownAgents,
      KnownFavourites,
      ProvidersThere,
      RenameAgent,
      RemoveAgent,
      SaveFavourite,
      MoveFavourite,
      RemoveFavourite,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    updates: Schema.Array(WaitingUpdate),
    at: Place,
    isAlone: Schema.Boolean,
  },
  message: {
    Went,
    UpdateAsked: Schema.Struct({ app: AppId }).annotate({
      title: 'Update an App',
      description: 'Moves the App to its newest, on every Computer.',
    }),
    AppAdded: Schema.Struct({ app: AppId }).annotate({
      title: 'Add an App here',
      description: 'Adds an App to this Computer, and runs it.',
    }),
    LocalAppAdded: NewLocalApp,
    AppRemoved: Schema.Struct({ app: AppId }).annotate({
      title: 'Remove an App from here',
      description: 'Takes the App off this Computer. What it kept stays on it.',
    }),
    Refused: { why: Schema.String.annotate({ examples: ['It is not here'] }) },
    DeleteDataAsked: Schema.Struct({ app: AppId }).annotate({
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
    Went,
    UpdateAsked: { app: Schema.String },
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
