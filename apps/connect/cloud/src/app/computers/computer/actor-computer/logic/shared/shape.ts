import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../../capabilities/account/contract/index.ts';
import {
  AccountData,
  InstanceChange,
} from '../../../../../logic/shared/index.ts';

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: whether it is online, and its Instances, each with its Runner and Status, to add, stop, start or delete.',
  requires: [Account],
  input: Schema.Struct({ id: Schema.String }),
  model: {
    id: Schema.String,
    account: Schema.NullOr(AccountData),
    heard: Schema.Boolean,
  },
  message: {
    AccountRead: { account: Schema.NullOr(AccountData) },
    InstanceChanged: Schema.Struct({ change: InstanceChange }).annotate({
      description:
        'Add, stop, start or delete one Instance on this Computer. Deleting stops it and keeps its data on the Computer',
    }),
    Asked: {},
  },
});
