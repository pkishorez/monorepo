import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  BuildLocalApp,
  Computer,
  KnownApps,
  KnownComputers,
} from '../../../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../../../shared/index.ts';
import { WaitingUpdate, Went } from '../../../../../../shared/index.ts';

const Why = Schema.String.annotate({ examples: ['It is not here'] });

export const AppSettingsShape = Actor.define('AppSettings', {
  description:
    'One App on one Computer: how it is, its update or its builds, and taking it off that Computer',
  requires: [
    ConnectServer,
    ...Replica.requires(KnownComputers, KnownApps, BuildLocalApp),
  ],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    updates: Schema.Array(WaitingUpdate),
    app: Schema.String,
  },
  message: {
    Went,
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description: 'Asks Cloud again whether an update of the App waits.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update the App',
      description: 'Moves the App to its newest, on every Computer.',
    }),
    BuildAsked: Schema.Struct({
      verb: Schema.Literals(['Reload', 'Stop']),
    }).annotate({
      title: 'Build a Local App, or stop',
      description:
        'Builds the App again from its folder and restarts it, or ends the build that is under way.',
    }),
    BuildAnswered: { why: Schema.NullOr(Why) },
    RemoveAsked: Schema.Struct({}).annotate({
      title: 'Remove the App from here',
      description: 'Takes the App off this Computer. What it kept stays on it.',
    }),
  },
  emits: {
    Went,
    UpdateAsked: {},
    Removed: {},
    Refused: { why: Schema.String },
  },
  data: { computers: KnownComputers.data, apps: KnownApps.data },
});
