import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Reach } from '../../../../../../services/reach/contract/index.ts';
import {
  ComputerRow,
  PluginStatus,
} from '../../../../../logic/shared/index.ts';

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const StatusShape = Actor.define('Status', {
  description:
    'One Plugin on one Computer, drawn the same way for every Plugin: whether it runs, its log, restart, and turning it on or off.',
  requires: [CurrentAccount, Cloud, Reach],
  input: Schema.Struct({ computer: Schema.String, plugin: Schema.String }),
  model: {
    computer: Schema.String,
    plugin: Schema.String,
    account: Schema.NullOr(Schema.String),
    row: Schema.NullOr(ComputerRow),
    enabled: Schema.NullOr(Schema.Boolean),
    live: Schema.NullOr(PluginStatus),
    heard: Schema.Boolean,
    log: Schema.Array(Schema.String),
    at: Schema.Finite,
    busy: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    AccountChanged: { account: Schema.NullOr(Schema.String) },
    Listed: {
      row: Schema.NullOr(ComputerRow),
      enabled: Schema.NullOr(Schema.Boolean),
      at: Schema.Finite,
    },
    ListFailed: { reason: Schema.String },
    Heard: { status: Schema.NullOr(PluginStatus) },
    LogRead: { lines: Schema.Array(Schema.String) },
    Restarted: asked({}, 'Start this Plugin again on its Computer'),
    Toggled: asked(
      { enabled: Schema.Boolean },
      'Turn this Plugin on or off for its Computer, keeping its data',
    ),
    Settled: {},
    Failed: { reason: Schema.String },
  },
});
