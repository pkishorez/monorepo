import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { AccountData } from '../../../../logic/shared/index.ts';

export const PluginsShape = Actor.define('Plugins', {
  description:
    'The home screen: every Plugin the App has, each with the Computers it is turned on for, then every Computer of the User.',
  requires: [Account],
  model: { account: Schema.NullOr(AccountData), heard: Schema.Boolean },
  message: { AccountRead: { account: Schema.NullOr(AccountData) } },
});
