import { Schema } from 'effect';
import { Replica } from '@kestack/replica-toolkit';
import { AccountGroup } from './groups.ts';

export const LastTab = Replica.collection('tab', {
  group: AccountGroup,
  schema: Schema.Struct({ id: Schema.Literal('tab'), tab: Schema.String }),
  id: 'id',
});

export const Accepted = Replica.collection('accepted', {
  group: AccountGroup,
  schema: Schema.Struct({
    plugin: Schema.String,
    keys: Schema.Array(Schema.String),
    agents: Schema.Boolean,
    files: Schema.Boolean,
    network: Schema.Boolean,
  }),
  id: 'plugin',
});
