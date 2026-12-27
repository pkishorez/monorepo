import { Schema } from 'effect';
import { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownRelease } from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectUiCode } from '../../../services/connect-ui-code/contract/index.ts';
import { ConnectUiPage } from '../../../services/connect-ui-page/contract/index.ts';
import { Page } from '../../../services/page/contract/index.ts';
import { AccountAsk } from '../../shared/index.ts';

const Which = Schema.String.annotate({ examples: ['ui-1 server-1'] });

const Why = Schema.String.annotate({ examples: ['Cloud can’t be reached'] });

export const ConnectUiShape = Actor.define('ConnectUi', {
  description:
    'The Connect one account is on: downloads its screens, shows them over the page, and answers what they ask. Until a first Computer signs in there is none, and it says how to connect one',
  requires: [
    Cloud,
    ConnectUiCode,
    ConnectUiPage,
    Page,
    ...Replica.requires(KnownRelease),
  ],
  props: Accounts.fields,
  state: {
    Opening: {},
    Shown: { which: Which },
    Failed: { which: Which, why: Why },
    Updating: { which: Which },
  },
  message: {
    PageShown: { which: Which },
    PageFailed: { which: Which, why: Why },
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
    AccountAsked: Schema.Struct({ ask: AccountAsk }).annotate({
      title: 'Change accounts',
      description:
        'Adds an account on this device, shows another one, or signs out of the one shown or of all.',
    }),
  },
  emits: { AccountAsked: { ask: AccountAsk } },
  data: { release: KnownRelease.data },
});
