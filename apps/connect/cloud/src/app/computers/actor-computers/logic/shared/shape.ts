import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';

export const ComputersShape = Actor.define('Computers', {
  description:
    'Computers: every Computer with how its Instances are doing at a glance, or how to connect the first one, from what this phone saved and then from Connect Cloud.',
  requires: [Account],
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  message: {
    Retried: Schema.Struct({}).annotate({
      description: 'Ask Connect Cloud for the Computers again now',
    }),
  },
});
