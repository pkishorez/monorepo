import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  KnownComputers,
  KnownReleases,
} from '../../../../../../../replica/index.ts';
import { Account, Connections } from '../../../../../../shared/index.ts';
import { Outcome } from '../../shared/index.ts';

export const AppShape = Actor.define('App', {
  description:
    'One App’s page: which Computers run it, opening it, and removing it',
  requires: Replica.requires(KnownComputers, KnownReleases),
  props: {
    account: Account,
    connections: Connections,
    app: Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      description: Schema.String,
      version: Schema.String,
    }),
    outcome: Outcome,
  },
  message: {
    ComputerTurned: Schema.Struct({
      computerId: Schema.String.annotate({ examples: ['ada-macbook'] }),
      on: Schema.Boolean,
    }).annotate({
      title: 'Turn it on or off on a Computer',
      description:
        'Runs the App on that Computer, or stops it there and keeps its data.',
    }),
    OpenAsked: Schema.Struct({}).annotate({
      title: 'Open',
      description: 'Goes to the App’s own tab.',
    }),
    RemoveAsked: Schema.Struct({}).annotate({
      title: 'Remove this App',
      description:
        'Takes the App off every Computer and off the User’s list. What it kept stays on each Computer.',
    }),
  },
  emits: {
    Set: { computerId: Schema.String, on: Schema.Boolean },
    Opened: {},
    Removed: {},
  },
  data: { computers: KnownComputers.data, releases: KnownReleases.data },
});
