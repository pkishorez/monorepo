import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddApp,
  AddLocalApp,
  BuildLocalApp,
  ChangeComputer,
  DeleteData,
  FoldersThere,
  HapticsOn,
  KnownAgents,
  KnownComputers,
  KnownApps,
  KnownFavourites,
  KnownNews,
  LocalAppsMade,
  MoveFavourite,
  NewLocalApp,
  ProvidersThere,
  RemoveAgent,
  RemoveApp,
  RemoveFavourite,
  RenameAgent,
  SaveFavourite,
  ReduceMotion,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { Connections, Who } from '../../../../shared/index.ts';
import { Place, WaitingUpdate, Went, Which } from '../../shared/index.ts';
import { RemovedApp } from './shared/index.ts';

const Why = Schema.String.annotate({
  examples: ['Stop this computer before you remove it.'],
});

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

const ComputerId = Schema.String.annotate({ examples: ['ada-macbook'] });

const Reached = Schema.Array(
  Schema.Struct({
    computerId: Schema.String,
    at: Schema.NullOr(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
).annotate({
  examples: [
    [
      {
        computerId: 'ada-macbook',
        at: { address: 'https://ada-macbook.test', key: 'one' },
      },
    ],
    [{ computerId: 'ada-macbook', at: null }],
  ],
});

export const ComputersShape = Actor.define('Computers', {
  description:
    'The User’s Computers, as Cloud last said, each with its Apps and agents, and the settings opened from them',
  requires: [
    Cloud,
    ConnectServer,
    CloudUi,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      KnownNews,
      AddApp,
      AddLocalApp,
      RemoveApp,
      ChangeComputer,
      DeleteData,
      KnownAgents,
      FoldersThere,
      LocalAppsMade,
      BuildLocalApp,
      HapticsOn,
      ReduceMotion,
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
    account: Who.fields.account,
    accounts: Who.fields.accounts,
    switchingTo: Who.fields.switchingTo,
    accountProblem: Who.fields.problem,
    connections: Connections,
    at: Place,
    updates: Schema.Array(WaitingUpdate),
  },
  state: {
    Still: {},
    Reloading: {},
  },
  model: {
    refused: Schema.NullOr(Why),
    removed: Schema.NullOr(RemovedApp),
    changed: Schema.Array(Schema.String),
    saidAt: Place,
    bringing: Schema.NullOr(Schema.Array(Schema.String)),
  },
  message: {
    Went,
    BringAsked: Schema.Struct({}).annotate({
      title: 'Connect another Computer',
      description:
        'Shows how to connect one more Computer, and waits for it to arrive.',
    }),
    BringClosed: {},
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Reload',
      description: 'Asks Cloud again for the Computers, the Apps and updates.',
    }),
    Reloaded: {},
    UpdateAsked: { which: Which },
    AppAdded: { computerId: ComputerId, app: AppId },
    LocalAppAdded: {
      computerId: ComputerId,
      ...NewLocalApp.fields,
    },
    AppRemoved: { computerId: ComputerId, app: AppId },
    ComputerChanged: Schema.Struct({
      computerId: ComputerId,
      to: Schema.Literals(['Running', 'Stopped', 'Removed']),
    }).annotate({
      title: 'Stop, start or remove a Computer',
      description:
        'Stops everything Connect runs on a Computer, runs its Apps again, or takes a stopped one off the list.',
    }),
    DataUnwanted: { computerId: ComputerId, app: AppId },
    ChangeKept: {
      computers: Reached,
    },
    DataDeleted: {},
    ChangeRefused: { why: Why },
    NoticeGone: { notice: Schema.Literals(['refused', 'removed']) },
  },
  emits: { Went, UpdateAsked: { which: Which } },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    news: KnownNews.data,
  },
});
