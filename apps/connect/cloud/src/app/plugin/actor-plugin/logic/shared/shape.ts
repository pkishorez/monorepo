import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Account } from '../../../../capabilities/account/contract/index.ts';
import { AccountData } from '../../../../logic/shared/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';

export const PluginShape = Actor.define('Plugin', {
  description:
    "One Plugin's own screens, handed every Instance of it on every Computer.",
  requires: [Account, Reach],
  input: Schema.Struct({ plugin: Schema.String }),
  model: {
    plugin: Schema.String,
    account: Schema.NullOr(AccountData),
    heard: Schema.Boolean,
  },
  message: {
    AccountRead: { account: Schema.NullOr(AccountData) },
    TurnedOn: Schema.Struct({ computer: Schema.String }).annotate({
      description:
        "Add this Plugin's default Instance to one Computer, which downloads and runs it",
    }),
    Asked: {},
  },
});
