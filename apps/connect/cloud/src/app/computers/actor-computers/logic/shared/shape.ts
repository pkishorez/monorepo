import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../services/reach/contract/index.ts';
import { ComputerRow } from '../../../../logic/shared/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const Choice = Schema.Struct({
  name: Schema.String,
  enabled: Schema.Boolean,
});

export const ComputersShape = Actor.define('Computers', {
  description:
    "The User's Computers, each with every Plugin of the Catalog and whether it runs it.",
  requires: [CurrentAccount, Cloud, Reach],
  model: {
    account: Schema.NullOr(Schema.String),
    computers: Schema.Array(ComputerRow),
    choices: Schema.Record(Schema.String, Schema.Array(Choice)),
    at: Schema.Finite,
    busy: Schema.Array(Schema.String),
    problem: Schema.NullOr(Schema.String),
    listed: Schema.Boolean,
  },
  message: {
    AccountChanged: { account: Schema.NullOr(Schema.String) },
    Listed: {
      computers: Schema.Array(ComputerRow),
      choices: Schema.Record(Schema.String, Schema.Array(Choice)),
      at: Schema.Finite,
    },
    ListFailed: { reason: Schema.String },
    Toggled: asked(
      {
        computer: Schema.String,
        plugin: Schema.String,
        enabled: Schema.Boolean,
      },
      'Turn a Plugin on or off for one Computer: it downloads and runs it, or stops it, keeping its data',
    ),
    ToggleSettled: { computer: Schema.String, plugin: Schema.String },
    ToggleFailed: {
      computer: Schema.String,
      plugin: Schema.String,
      reason: Schema.String,
    },
  },
});
