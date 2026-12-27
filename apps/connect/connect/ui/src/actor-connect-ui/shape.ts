import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import { Connection, Connections, Downloads, Who } from './shared/index.ts';

const Why = Schema.String.annotate({
  examples: ['Connect can’t reach the page it opens in'],
});

export const ConnectUiShape = Actor.define('ConnectUi', {
  description:
    'Connect’s screens for the account signed in: keeps its Computers connected and its files on this device, and shows its tabs',
  requires: [CloudUi],
  state: {
    Opening: {},
    Failed: { why: Why },
    Open: {
      who: Who,
      connections: Connections,
      downloads: Downloads,
    },
  },
  message: {
    Opened: {
      who: Who,
      connectServer: Schema.String.annotate({ examples: ['connect-1'] }),
    },
    OpenFailed: { why: Why },
    TryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Opens Connect’s screens again after they could not open.',
    }),
    AccountsTold: { who: Who },
    ConnectionSaid: {
      computerId: Schema.String.annotate({ examples: ['ada-macbook'] }),
      connection: Connection,
    },
    DownloadsTold: { downloads: Downloads },
  },
});
