import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';

export const HomeShape = Actor.define('Home', {
  description:
    'The first screen: every Plugin with screens, then every Computer with its Instances, from what this phone saved and then from Connect Cloud.',
  requires: [Account],
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  message: {
    Retried: Schema.Struct({}).annotate({
      description: 'Ask Connect Cloud for the Computers again now',
    }),
  },
});
