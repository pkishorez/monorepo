import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
  Release,
} from '../../../replica/index.ts';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Back } from '../../../services/back/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { CloudUi } from '../../../services/cloud-ui/contract/index.ts';
import { ConnectServer } from '../../../services/connect-server/contract/index.ts';
import { Connections, Downloads, Who } from '../../shared/index.ts';
import { Place, Went } from './shared/index.ts';

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

export const TabsShape = Actor.define('Tabs', {
  description:
    'Where the signed-in User is: on the Computers tab, in the settings, or on the tab of one of their Apps. An App opened once keeps running behind the others. It also updates Connect and every App, wherever Update is pressed',
  requires: [
    AppCode,
    Back,
    Cloud,
    CloudUi,
    ConnectServer,
    ...Replica.requires(KnownComputers, KnownApps, KnownNews),
  ],
  props: {
    account: Who.fields.account,
    accounts: Who.fields.accounts,
    switchingTo: Who.fields.switchingTo,
    accountProblem: Who.fields.problem,
    connections: Connections,
    downloads: Downloads,
  },
  state: {
    Still: {},
    Updating: { update: Release.fields.update },
  },
  model: {
    at: Place,
    opened: Schema.Array(Schema.String),
    notUpdated: Schema.NullOr(Why),
  },
  message: {
    Went,
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description:
        'Moves Connect and its Apps to the newest release on every Computer. Only what changed restarts.',
    }),
    Updated: {},
    NotUpdated: { why: Why },
    AppGone: { app: Schema.String.annotate({ examples: ['todos', 'notes'] }) },
  },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    news: KnownNews.data,
  },
});
