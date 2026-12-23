import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  ChangeComputer,
  KnownComputers,
  KnownReleases,
} from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';

const ComputerId = Schema.String.annotate({
  examples: ['ada-macbook', 'ada-mini'],
});

const Why = Schema.String.annotate({
  examples: ['Stop this computer before you remove it.'],
});

export const ComputersShape = Actor.define('Computers', {
  description:
    "The signed-in User's Computers, as Cloud knows them: each can be stopped, started and removed",
  requires: [
    Cloud,
    ConnectServer,
    ...Replica.requires(KnownComputers, KnownReleases, ChangeComputer),
  ],
  model: { refused: Schema.NullOr(Why) },
  message: {
    StopAsked: Schema.Struct({ computerId: ComputerId }).annotate({
      title: 'Stop a Computer',
      description:
        'Stops Connect and its Apps on one Computer, until it is started again.',
    }),
    StartAsked: Schema.Struct({ computerId: ComputerId }).annotate({
      title: 'Start a Computer',
      description:
        'Runs Connect and the same Apps again on a stopped Computer, within a minute.',
    }),
    RemoveAsked: Schema.Struct({ computerId: ComputerId }).annotate({
      title: 'Remove a Computer',
      description:
        'Signs a stopped Computer out and takes it off the list; its data stays on it.',
    }),
    ChangeKept: {},
    ChangeRefused: { why: Why },
  },
  data: { known: KnownComputers.data, releases: KnownReleases.data },
});
