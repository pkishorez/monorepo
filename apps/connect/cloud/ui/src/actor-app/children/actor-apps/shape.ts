import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AppCatalog,
  Choose,
  ChosenApps,
  KnownComputers,
} from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Why = Schema.String.annotate({
  examples: ['todos 9.0.0 is not in the catalog'],
});

export const AppsShape = Actor.define('Apps', {
  description:
    'Every App the User may run, and on which of their Computers each runs: the choice Cloud keeps, changed with one Choose',
  requires: [
    Cloud,
    ConnectServer,
    ...Replica.requires(AppCatalog, ChosenApps, KnownComputers, Choose),
  ],
  model: {
    opened: Schema.NullOr(AppId),
    refused: Schema.NullOr(Why),
  },
  message: {
    ComputerTurned: Schema.Struct({
      id: AppId,
      computerId: ComputerId,
      enabled: Schema.Boolean,
    }).annotate({
      title: 'Turn on a Computer',
      description:
        'Runs an App on one Computer, or stops it there; its data stays on the Computer.',
    }),
    NewComputersTurned: Schema.Struct({
      id: AppId,
      onNewComputers: Schema.Boolean,
    }).annotate({
      title: 'Add to new Computers',
      description:
        'Says whether a Computer the User adds later runs this App from the start.',
    }),
    AppUpdated: Schema.Struct({ id: AppId }).annotate({
      title: 'Update the App',
      description:
        'Moves an App to the newest version the chosen Connect can run, on every Computer.',
    }),
    AppRemoved: Schema.Struct({ id: AppId }).annotate({
      title: 'Remove the App',
      description:
        'Stops an App on every Computer; the data it kept stays on each one.',
    }),
    AppOpened: Schema.Struct({ id: AppId }).annotate({
      title: 'Open the App',
      description: 'Shows an App, from a Computer it runs on.',
    }),
    AppClosed: Schema.Struct({}).annotate({
      title: 'Close the App',
      description: 'Goes back to the list of Apps.',
    }),
    ChoiceKept: {},
    ChoiceRefused: { why: Why },
  },
  data: {
    catalog: AppCatalog.data,
    chosen: ChosenApps.data,
    known: KnownComputers.data,
  },
});
