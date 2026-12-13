import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Host } from '../../../services/host/contract/index.js';
import { Opening } from '../../../services/opening/contract/index.js';
import { Reach, Transport } from '../../../shared/index.js';

export const AccountsShape = Actor.define('Accounts', {
  description:
    'Which account the app opens on this device: it waits for the Hub and Connect, opens the account they name or the one this device opened last, follows a switch, and clears every account’s copy when asked',
  requires: [Host, Transport, Opening],
  state: {
    Opening: {},
    Recalling: {},
    Waiting: {},
    Open: { account: Schema.String },
    Clearing: {},
    ClearFailed: { why: Schema.String },
  },
  model: {
    reach: Reach,
    waited: Schema.Boolean,
    heard: Schema.NullOr(Schema.String),
  },
  message: {
    ClearAsked: Schema.Struct({}).annotate({
      description:
        'Clear every account’s copy of the app on this device, then reload; nothing on a Computer changes',
    }),
    ReloadAsked: Schema.Struct({}).annotate({
      description: 'Reload the page after clearing it failed',
    }),
    HostAnswered: { account: Schema.NullOr(Schema.String) },
    Recalled: { account: Schema.NullOr(Schema.String) },
    SessionAnswered: { account: Schema.String },
    Reached: { reach: Reach },
    Waited: {},
    NotCleared: { why: Schema.String },
  },
});
