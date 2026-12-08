import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Envelope } from '../../../../../server/rpc/contract/index.ts';
import { Time } from '../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../services/vault/contract/index.ts';

export const EnvelopeShape = Actor.define('Envelope', {
  description:
    'A letter as the person it was written to sees it, from its link: sealed while its author keeps visiting, open once they stop.',
  requires: [Vault, Time],
  input: Schema.Struct({ link: Schema.String }),
  model: { link: Schema.String },
  state: {
    Opening: {},
    Sealed: {
      from: Schema.String,
      to: Schema.String,
      lastSeen: Schema.Finite,
      opensAt: Schema.Finite,
    },
    Open: {
      from: Schema.String,
      to: Schema.String,
      body: Schema.String,
      writtenAt: Schema.Finite,
    },
    Missing: {},
    Unreachable: { reason: Schema.String },
  },
  data: { now: { schema: Schema.Finite, initial: 0 } },
  message: {
    Found: { envelope: Envelope },
    Missed: {},
    Refused: { reason: Schema.String },
    TimeCame: {},
    RetryChosen: Schema.Struct({}).annotate({
      description: 'Ask the vault for this letter again',
    }),
  },
});
