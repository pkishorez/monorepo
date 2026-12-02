import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CustomPlugin } from '@kestack/connect/computer';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { NOTHING_SAVED, Saved } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

export const Open = Schema.Struct({
  computer: Schema.String,
  plugin: Schema.String,
});
export type Open = typeof Open.Type;

export const CustomListShape = Actor.define('CustomList', {
  description:
    'Every Custom Plugin on the Account’s Computers, as each Computer lists it over its Computer API, for the rail and the Custom page',
  requires: [Account, Reach],
  props: { open: Schema.NullOr(Open) },
  data: { saved: { schema: Saved, initial: NOTHING_SAVED } },
  model: {
    listed: Schema.Record(Schema.String, Schema.Array(CustomPlugin)),
  },
  message: {
    Listed: { computer: Schema.String, customs: Schema.Array(CustomPlugin) },
  },
});
