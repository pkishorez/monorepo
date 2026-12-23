import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  KnownComputers,
  KnownReleases,
  SetApp,
  UpdateEverything,
} from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';

const AppId = Schema.String.annotate({ examples: ['todos', 'notes'] });

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Why = Schema.String.annotate({
  examples: ['notes is not in the versions you are on'],
});

export const AppsShape = Actor.define('Apps', {
  description:
    'Every App the User may run, on which of their Computers each runs, and one Update for all of it',
  requires: [
    Cloud,
    ConnectServer,
    ...Replica.requires(
      KnownComputers,
      KnownReleases,
      SetApp,
      UpdateEverything,
    ),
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
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update everything',
      description:
        'Moves Connect and every App to the latest version, on every Computer.',
    }),
    AppOpened: Schema.Struct({ id: AppId }).annotate({
      title: 'Open the App',
      description: 'Shows an App, from a Computer it runs on.',
    }),
    AppClosed: Schema.Struct({}).annotate({
      title: 'Close the App',
      description: 'Goes back to the list of Apps.',
    }),
    ChangeKept: {},
    ChangeRefused: { why: Why },
  },
  data: {
    releases: KnownReleases.data,
    known: KnownComputers.data,
  },
});
