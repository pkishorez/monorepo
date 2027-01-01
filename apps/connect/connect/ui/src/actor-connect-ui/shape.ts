import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Voice } from '@kestack/plugin-voice';
import { Replica } from '@kestack/replica-toolkit';
import { ReduceMotion } from '../replica/index.ts';
import { Address } from '../services/address/contract/index.ts';
import { CloudUi } from '../services/cloud-ui/contract/index.ts';
import { Pointer } from '../services/pointer/contract/index.ts';
import {
  Connection,
  Connections,
  Downloads,
  Heard,
  Talk,
  TalkId,
  TalkNow,
  Who,
} from './shared/index.ts';

const Why = Schema.String.annotate({
  examples: ['Connect can’t reach the page it opens in'],
});

const OpenedAt = Schema.String.annotate({
  examples: ['/', '/assistant', '/apps/todos'],
});

export const ConnectUiShape = Actor.define('ConnectUi', {
  description:
    'Connect’s screens for the account signed in: keeps its Computers connected and its files on this device, shows its tabs, and holds the one microphone they share',
  requires: [
    Address,
    CloudUi,
    Pointer,
    Voice,
    ...Replica.requires(ReduceMotion),
  ],
  state: {
    Opening: {},
    Failed: { why: Why },
    Open: {
      address: OpenedAt,
      who: Who,
      connections: Connections,
      downloads: Downloads,
      hasMicrophone: Schema.Boolean,
      isTouch: Schema.Boolean,
      talk: Schema.NullOr(TalkNow),
    },
  },
  message: {
    Opened: {
      address: OpenedAt,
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
    MicrophoneTold: { isThere: Schema.Boolean },
    PointerTold: { isTouch: Schema.Boolean },
    TalkBegan: { talk: Talk },
    TalkHeard: Heard,
    TalkLeft: { talkId: TalkId },
    TalkDropped: Schema.Struct({}).annotate({
      title: 'Throw the recording away',
      description:
        'Ends the recording under way, wherever it was started, without keeping what was said.',
    }),
  },
});
