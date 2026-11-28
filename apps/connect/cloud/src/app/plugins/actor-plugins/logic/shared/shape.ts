import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { AccountData } from '../../../../logic/shared/index.ts';

export const PluginsShape = Actor.define('Plugins', {
  description:
    'Every Plugin the App has, each with the Computers it is turned on for.',
  requires: [Account],
  model: { account: Schema.NullOr(AccountData), heard: Schema.Boolean },
  message: { AccountRead: { account: Schema.NullOr(AccountData) } },
});
