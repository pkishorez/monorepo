import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';

export const HomeShape = Actor.define('Home', {
  description:
    'Home: what Connect is, then every Plugin with screens and every Computer with its Instances at a glance, from what this phone saved and then from Connect Cloud.',
  requires: [Account],
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  message: {
    Retried: Schema.Struct({}).annotate({
      description: 'Ask Connect Cloud for the Computers again now',
    }),
  },
});
