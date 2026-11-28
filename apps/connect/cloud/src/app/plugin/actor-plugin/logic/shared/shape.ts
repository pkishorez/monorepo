import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import { ComputerRow } from '../../../../logic/shared/index.ts';

export const PluginShape = Actor.define('Plugin', {
  description:
    "One Plugin's own screens, handed a Link to each of the User's Computers that runs it.",
  requires: [CurrentAccount, Cloud, Reach],
  input: Schema.Struct({ plugin: Schema.String }),
  model: {
    plugin: Schema.String,
    account: Schema.NullOr(Schema.String),
    computers: Schema.Array(ComputerRow),
    at: Schema.Finite,
    listed: Schema.Boolean,
  },
  message: {
    AccountChanged: { account: Schema.NullOr(Schema.String) },
    Listed: { computers: Schema.Array(ComputerRow), at: Schema.Finite },
    ListFailed: { reason: Schema.String },
  },
});
