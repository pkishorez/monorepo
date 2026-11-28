import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../../capabilities/account/contract/index.ts';
import { AccountData } from '../../../../../logic/shared/index.ts';

export const ComputerShape = Actor.define('Computer', {
  description:
    'One Computer: whether it is online, and every Plugin of the App with whether it runs it.',
  requires: [Account],
  input: Schema.Struct({ id: Schema.String }),
  model: {
    id: Schema.String,
    account: Schema.NullOr(AccountData),
    heard: Schema.Boolean,
  },
  message: {
    AccountRead: { account: Schema.NullOr(AccountData) },
    Toggled: Schema.Struct({
      plugin: Schema.String,
      enabled: Schema.Boolean,
    }).annotate({
      description:
        'Turn a Plugin on or off for this Computer: it downloads and runs it, or stops it, keeping its data',
    }),
    Asked: {},
  },
});
