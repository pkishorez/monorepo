import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { AccountData } from '../../../../logic/shared/index.ts';

export const ComputersShape = Actor.define('Computers', {
  description:
    "The User's Computers: whether each is online and how many Plugins it runs.",
  requires: [Account],
  model: { account: Schema.NullOr(AccountData), heard: Schema.Boolean },
  message: { AccountRead: { account: Schema.NullOr(AccountData) } },
});
