import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Pulse,
  WaitDays,
} from '../../../../../../../server/rpc/contract/index.ts';
import { Time } from '../../../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../../../services/vault/contract/index.ts';

export const Seen = Schema.Struct({
  pulse: Schema.NullOr(Pulse),
  reachable: Schema.Boolean,
});
export type Seen = typeof Seen.Type;

export const PresenceShape = Actor.define('Presence', {
  description:
    'When the author was last here, how long their letters wait without a visit, and when they would open if the author stopped coming.',
  requires: [Vault, Time],
  input: Schema.Struct({ account: Schema.String }),
  model: {
    account: Schema.String,
    changing: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    seen: { schema: Seen, initial: { pulse: null, reachable: true } },
    now: { schema: Schema.Finite, initial: 0 },
  },
  message: {
    WaitChosen: Schema.Struct({ waitDays: WaitDays }).annotate({
      description:
        'How many days without a visit the letters wait before they open: 7, 30 or 90',
    }),
    WaitEnded: { failed: Schema.NullOr(Schema.String) },
  },
});
