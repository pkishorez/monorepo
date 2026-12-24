import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AddApp,
  ChangeComputer,
  DeleteData,
  KnownComputers,
  KnownReleases,
  RemoveApp,
  SetApp,
  Update,
  UpdateApp,
} from '../../../../../replica/index.ts';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { NewBuild } from '../../../../../services/new-build/contract/index.ts';
import {
  AccountAsk,
  AccountAsked,
  Connections,
  Who,
} from '../../../../shared/index.ts';
import { Place, Went } from '../../shared/index.ts';

const Why = Schema.String.annotate({
  examples: ['Stop this computer before you remove it.'],
});

const NotUpdated = Schema.Struct({ app: Schema.String, why: Why });

export const ComputersShape = Actor.define('Computers', {
  description:
    'The one page with the User’s Computers and their Apps, as Cloud last said, and the page opened from it: a Computer, an App or the settings',
  requires: [
    Cloud,
    ConnectServer,
    NewBuild,
    ...Replica.requires(
      KnownComputers,
      KnownReleases,
      AddApp,
      RemoveApp,
      SetApp,
      Update,
      UpdateApp,
      ChangeComputer,
      DeleteData,
    ),
  ],
  props: { ...Who.fields, connections: Connections, at: Place },
  state: { Still: {}, Reloading: {} },
  model: {
    isPageOld: Schema.Boolean,
    refused: Schema.NullOr(Why),
    notUpdated: Schema.NullOr(NotUpdated),
    changed: Schema.Array(Schema.String),
    saidAt: Place,
  },
  message: {
    Went,
    ReloadAsked: Schema.Struct({}).annotate({
      title: 'Reload',
      description:
        'Asks Cloud again for the Computers, the Apps and their versions.',
    }),
    Reloaded: {},
    AppAdded: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Add an App',
      description:
        'Puts an App on the User’s list. With one Computer it runs there; with more, its page opens to choose.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description: 'Moves Connect and every added App to its latest version.',
    }),
    AppUpdateAsked: Schema.Struct({
      app: Schema.String.annotate({ examples: ['todos', 'notes'] }),
    }).annotate({
      title: 'Update one App',
      description:
        'Moves one App to its latest version, and leaves everything else as it is.',
    }),
    AppNotUpdated: { app: Schema.String, why: Why },
    PageSaid: { isOld: Schema.Boolean },
    PageAsked: Schema.Struct({}).annotate({
      title: 'Reload page',
      description: 'Opens the newer version of this page.',
    }),
    AppRemoved: { app: Schema.String },
    AppSet: {
      computerId: Schema.String,
      app: Schema.String,
      on: Schema.Boolean,
    },
    ComputerChanged: Schema.Struct({
      computerId: Schema.String.annotate({ examples: ['ada-macbook'] }),
      to: Schema.Literals(['Running', 'Stopped', 'Removed']),
    }).annotate({
      title: 'Stop, start or remove a Computer',
      description:
        'Stops everything Connect runs on a Computer, runs its Apps again, or takes a stopped one off the list.',
    }),
    DataUnwanted: { computerId: Schema.String, app: Schema.String },
    ChangeKept: {
      computers: Schema.Array(
        Schema.Struct({
          computerId: Schema.String,
          at: Schema.NullOr(
            Schema.Struct({ address: Schema.String, key: Schema.String }),
          ),
        }),
      ),
    },
    DataDeleted: {},
    ChangeRefused: { why: Why },
    AccountAsked,
  },
  emits: { Went, AccountAsked: { ask: AccountAsk } },
  data: { computers: KnownComputers.data, releases: KnownReleases.data },
});
