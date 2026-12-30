import { Schema } from 'effect';
import { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { Downloads } from '@kestack/plugin-downloads';
import { Replica, ReplicaStorage } from '@kestack/replica-toolkit';
import { KnownRelease } from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectUiCode } from '../../../services/connect-ui-code/contract/index.ts';
import { ConnectUiPage } from '../../../services/connect-ui-page/contract/index.ts';
import { Page } from '../../../services/page/contract/index.ts';
import { AccountAsk } from '../../shared/index.ts';

const Which = Schema.String.annotate({ examples: ['ui-1 server-1'] });

const Part = Schema.NullOr(Schema.Finite).annotate({ examples: [0.4, null] });

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

export const ConnectScreenShape = Actor.define('ConnectScreen', {
  description:
    'The Connect one account is on: downloads its screens, shows them over the page, and answers what they ask. Until a first Computer signs in there is none, and it says how to connect one',
  requires: [
    Cloud,
    ConnectUiCode,
    ConnectUiPage,
    Page,
    Downloads,
    ReplicaStorage,
    ...Replica.requires(KnownRelease),
  ],
  props: Accounts.fields,
  state: {
    Opening: {
      getting: Schema.NullOr(Schema.Struct({ part: Part })),
      isLong: Schema.Boolean,
    },
    Shown: { which: Which },
    Failed: { which: Which, why: Why },
    Updating: { which: Which },
    Broken: { which: Which, why: Why, notReset: Schema.NullOr(Why) },
    Resetting: { which: Which, why: Why },
  },
  message: {
    PartSeen: { part: Part },
    DownloadEnded: {},
    TookLong: {},
    PageShown: { which: Which },
    PageFailed: { which: Which, why: Why },
    PageBroke: { which: Which, why: Why },
    NotReset: { why: Why },
    Updated: {},
    Reloaded: {},
    TryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Opens Connect again after it could not be opened.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update Connect',
      description:
        'Moves the account to the newest Connect after the one it is on could not be opened.',
    }),
    ResetAsked: Schema.Struct({}).annotate({
      title: 'Reset Connect',
      description:
        'Moves the account to the newest Connect, deletes what Connect itself keeps on this device, and reloads the page, after the Connect it is on broke. What Apps keep stays.',
    }),
    AccountAsked: Schema.Struct({ ask: AccountAsk }).annotate({
      title: 'Change accounts',
      description:
        'Adds an account on this device, shows another one, or signs out of the one shown or of all.',
    }),
  },
  emits: { AccountAsked: { ask: AccountAsk } },
  data: { release: KnownRelease.data },
});
