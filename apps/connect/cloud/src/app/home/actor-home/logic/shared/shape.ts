import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { ComputerRow } from '../../../../logic/shared/index.ts';

export const HomeShape = Actor.define('Home', {
  description:
    'Every Plugin the App has, each with the Computers in the Computer Filter that run it.',
  requires: [CurrentAccount, Cloud],
  model: {
    account: Schema.NullOr(Schema.String),
    computers: Schema.Array(ComputerRow),
    at: Schema.Finite,
    filter: Schema.NullOr(Schema.String),
    listed: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    AccountChanged: { account: Schema.NullOr(Schema.String) },
    Listed: { computers: Schema.Array(ComputerRow), at: Schema.Finite },
    ListFailed: { reason: Schema.String },
    Filtered: Schema.Struct({
      computer: Schema.NullOr(Schema.String),
    }).annotate({
      description:
        'Show the Plugins of every Computer (null), or of one Computer by its id',
    }),
  },
});
