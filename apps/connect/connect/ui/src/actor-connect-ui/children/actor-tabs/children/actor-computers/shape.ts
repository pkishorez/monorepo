import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddApp,
  ChangeComputer,
  DeleteData,
  KnownComputers,
  KnownApps,
  KnownNews,
  Release,
  RemoveApp,
  SetApp,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { AccountAsked, Connections, Who } from '../../../../shared/index.ts';
import { Place, Went } from '../../shared/index.ts';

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
    'The one page with the User’s Computers and their Apps, as Cloud last said, and the page opened from it: a Computer, an App or the settings',
  requires: [
    Cloud,
    ConnectServer,
    CloudUi,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      KnownNews,
      AddApp,
      RemoveApp,
      SetApp,
      ChangeComputer,
      DeleteData,
    ),
  ],
  props: {
    account: Who.fields.account,
    accounts: Who.fields.accounts,
    switchingTo: Who.fields.switchingTo,
    accountProblem: Who.fields.problem,
    connections: Connections,
    at: Place,
  },
  state: {
    Still: {},
    Reloading: {},
    Updating: { update: Release.fields.update },
  },
  model: {
    refused: Schema.NullOr(Why),
    notUpdated: Schema.NullOr(Why),
    changed: Schema.Array(Schema.String),
    saidAt: Place,
  },
  message: {
    Went,
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Reload',
      description: 'Asks Cloud again for the Computers, the Apps and updates.',
    }),
    Reloaded: {},
    AppAdded: Schema.Struct({
      app: AppId,
    }).annotate({
      title: 'Add an App',
      description:
        'Adds an App to the User’s only Computer, or opens the App’s page to choose between more.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description:
        'Moves Connect and its Apps to the newest release on every Computer. Only what changed restarts.',
    }),
    Updated: {},
    NotUpdated: { why: Why },
    AppRemoved: {
      app: AppId,
      computerIds: Schema.Array(Schema.String).annotate({
        examples: [['ada-macbook']],
      }),
    },
    AppSet: {
      computerId: ComputerId,
      app: AppId,
      on: Schema.Boolean,
    },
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
    AccountAsked,
  },
  emits: { Went },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    news: KnownNews.data,
  },
});
